"""SQLite database layer for users and per-user isolated incident records."""

from __future__ import annotations

import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "incident_response.db"


def get_db_path() -> Path:
    custom = (os.getenv("DATABASE_PATH") or "").strip()
    return Path(custom) if custom else DEFAULT_DB_PATH


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row_factory and foreign keys enabled."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create users and incidents tables if they do not exist."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                google_sub TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                full_name TEXT,
                avatar_url TEXT,
                workspace_bank_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                created_at TEXT NOT NULL,
                last_login_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS incidents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                severity TEXT NOT NULL,
                error_category TEXT,
                possible_root_cause TEXT,
                actual_resolution TEXT,
                outcome TEXT,
                status TEXT NOT NULL DEFAULT 'investigating',
                retained_to_memory INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                resolved_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_incidents_user_id
                ON incidents(user_id, created_at DESC);
            """
        )


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def upsert_google_user(
    *,
    google_sub: str,
    email: str,
    full_name: str | None,
    avatar_url: str | None,
    workspace_bank_id_fn: Any,
) -> dict[str, Any]:
    """Create a new user on first Google login or update last_login_at for existing user."""
    init_db()
    now = _utc_now()

    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE google_sub = ? OR email = ?",
            (google_sub, email),
        ).fetchone()

        if row:
            conn.execute(
                """
                UPDATE users
                SET google_sub = ?,
                    email = ?,
                    full_name = COALESCE(?, full_name),
                    avatar_url = COALESCE(?, avatar_url),
                    last_login_at = ?
                WHERE id = ?
                """,
                (google_sub, email, full_name, avatar_url, now, row["id"]),
            )
            updated = conn.execute(
                "SELECT * FROM users WHERE id = ?", (row["id"],)
            ).fetchone()
            return dict(updated)

        user_id = str(uuid.uuid4())
        bank_id = workspace_bank_id_fn(user_id)
        conn.execute(
            """
            INSERT INTO users (
                id, google_sub, email, full_name, avatar_url,
                workspace_bank_id, status, created_at, last_login_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
            """,
            (user_id, google_sub, email, full_name, avatar_url, bank_id, now, now),
        )
        created = conn.execute(
            "SELECT * FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        return dict(created)


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    """Retrieve a user record by primary ID."""
    init_db()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        return dict(row) if row else None


def record_analyzed_incident(
    *,
    incident_id: str,
    user_id: str,
    title: str,
    description: str,
    severity: str,
    error_category: str | None,
    possible_root_cause: str | None,
) -> None:
    """Persist an analyzed incident owned by user_id in SQLite."""
    init_db()
    now = _utc_now()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO incidents (
                id, user_id, title, description, severity, error_category,
                possible_root_cause, status, retained_to_memory, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'investigating', 0, ?)
            """,
            (
                incident_id,
                user_id,
                title,
                description,
                severity,
                error_category,
                possible_root_cause,
                now,
            ),
        )


def mark_incident_resolved(
    *,
    incident_id: str,
    user_id: str,
    actual_resolution: str,
    outcome: str,
    root_cause: str | None = None,
    retained_to_memory: bool = True,
) -> None:
    """Update an incident owned by user_id as resolved (enforcing user_id ownership)."""
    init_db()
    now = _utc_now()
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT user_id FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()

        if existing and existing["user_id"] != user_id:
            raise PermissionError("You do not have permission to modify this incident.")

        if existing:
            conn.execute(
                """
                UPDATE incidents
                SET actual_resolution = ?,
                    outcome = ?,
                    possible_root_cause = COALESCE(?, possible_root_cause),
                    status = 'resolved',
                    retained_to_memory = ?,
                    resolved_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    actual_resolution,
                    outcome,
                    root_cause,
                    1 if retained_to_memory else 0,
                    now,
                    incident_id,
                    user_id,
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO incidents (
                    id, user_id, title, description, severity,
                    possible_root_cause, actual_resolution, outcome,
                    status, retained_to_memory, created_at, resolved_at
                )
                VALUES (?, ?, ?, ?, 'Medium', ?, ?, ?, 'resolved', ?, ?, ?)
                """,
                (
                    incident_id,
                    user_id,
                    f"Incident {incident_id}",
                    "Resolved incident",
                    root_cause,
                    actual_resolution,
                    outcome,
                    1 if retained_to_memory else 0,
                    now,
                    now,
                ),
            )
