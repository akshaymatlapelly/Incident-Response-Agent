"""Backend Google OAuth, SQLite user/incident persistence, and tenant isolation tests."""

from __future__ import annotations

import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import jwt
from fastapi.testclient import TestClient

from backend.auth import JWT_ALGORITHM, JWT_ISSUER, derive_user_bank_id, issue_backend_jwt
from backend.database import (
    get_connection,
    init_db,
    mark_incident_resolved,
    record_analyzed_incident,
    upsert_google_user,
)
from backend.main import app

TEST_JWT_SECRET = "unit-test-backend-jwt-secret-key-32bytes"


class TestSQLGoogleAuthAndIsolation(unittest.TestCase):
    def setUp(self) -> None:
        app.dependency_overrides.clear()
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.tmp_dir.name) / "test_ira.db")
        self.env_patch = patch.dict(
            os.environ,
            {
                "DATABASE_PATH": self.db_path,
                "JWT_SECRET_KEY": TEST_JWT_SECRET,
                "GOOGLE_CLIENT_ID": "test-google-client-id.apps.googleusercontent.com",
                "GOOGLE_CLIENT_SECRET": "test-google-client-secret-never-exposed",
            },
        )
        self.env_path_patch = patch(
            "backend.auth.ENV_PATH", Path(self.tmp_dir.name) / ".env.nonexistent"
        )
        self.env_path_patch.start()
        self.env_patch.start()
        init_db()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.env_patch.stop()
        self.env_path_patch.stop()
        app.dependency_overrides.clear()
        self.tmp_dir.cleanup()

    def test_public_endpoints_and_no_secret_leak(self) -> None:
        ping = self.client.get("/api/health/ping")
        self.assertEqual(ping.status_code, 200)

        cfg = self.client.get("/api/auth/google/config")
        self.assertEqual(cfg.status_code, 200)
        body = cfg.json()
        self.assertTrue(body["configured"])
        self.assertEqual(
            body["client_id"], "test-google-client-id.apps.googleusercontent.com"
        )
        self.assertNotIn("client_secret", body)
        self.assertNotIn("test-google-client-secret", cfg.text)

    def test_protected_endpoints_reject_missing_token(self) -> None:
        for method, path in [
            ("GET", "/api/auth/me"),
            ("GET", "/api/incidents/health"),
            ("GET", "/api/incidents/history"),
            ("POST", "/api/incidents/analyze"),
            ("POST", "/api/incidents/resolve"),
        ]:
            resp = self.client.request(method, path)
            self.assertEqual(resp.status_code, 401, f"{method} {path} must return 401")

    def test_expired_and_malformed_jwt_rejected(self) -> None:
        now = int(time.time())
        expired = jwt.encode(
            {
                "sub": "some-user",
                "iss": JWT_ISSUER,
                "iat": now - 7200,
                "exp": now - 60,
            },
            TEST_JWT_SECRET,
            algorithm=JWT_ALGORITHM,
        )
        resp_exp = self.client.get(
            "/api/auth/me", headers={"Authorization": f"Bearer {expired}"}
        )
        self.assertEqual(resp_exp.status_code, 401)

        resp_bad = self.client.get(
            "/api/auth/me", headers={"Authorization": "Bearer not.a.jwt"}
        )
        self.assertEqual(resp_bad.status_code, 401)

    @patch("backend.auth.verify_google_id_token")
    @patch("backend.auth.httpx.Client")
    def test_google_callback_creates_sql_user_and_logs_in(
        self, mock_httpx_cls: MagicMock, mock_verify_id: MagicMock
    ) -> None:
        mock_http = MagicMock()
        mock_httpx_cls.return_value.__enter__.return_value = mock_http
        mock_http.post.return_value = MagicMock(
            status_code=200,
            headers={"content-type": "application/json"},
            json=lambda: {"id_token": "mock-google-id-token"},
        )
        mock_verify_id.return_value = {
            "sub": "google-sub-999",
            "email": "sre@example.com",
            "name": "SRE Engineer",
            "picture": "https://example.com/pic.png",
        }

        resp = self.client.post(
            "/api/auth/google/callback",
            json={
                "code": "auth-code-123",
                "redirect_uri": "http://127.0.0.1:5173/auth/callback",
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["email"], "sre@example.com")
        self.assertEqual(data["user"]["full_name"], "SRE Engineer")

        # Verify /api/auth/me works with the issued JWT
        me = self.client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {data['access_token']}"},
        )
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["user_id"], data["user"]["user_id"])

    @patch("backend.main.get_incident_history")
    def test_cross_user_sql_and_hindsight_isolation(
        self, mock_history: MagicMock
    ) -> None:
        mock_history.return_value = []
        user_a = upsert_google_user(
            google_sub="sub-a",
            email="a@example.com",
            full_name="User A",
            avatar_url=None,
            workspace_bank_id_fn=derive_user_bank_id,
        )
        user_b = upsert_google_user(
            google_sub="sub-b",
            email="b@example.com",
            full_name="User B",
            avatar_url=None,
            workspace_bank_id_fn=derive_user_bank_id,
        )

        token_a = issue_backend_jwt(user_a)
        token_b = issue_backend_jwt(user_b)

        self.client.get(
            "/api/incidents/history",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        self.client.get(
            "/api/incidents/history",
            headers={"Authorization": f"Bearer {token_b}"},
        )

        call_a = mock_history.call_args_list[0].kwargs
        call_b = mock_history.call_args_list[1].kwargs
        self.assertNotEqual(call_a["bank_id"], call_b["bank_id"])

        # SQL incident ownership isolation
        record_analyzed_incident(
            incident_id="inc-owned-by-a",
            user_id=user_a["id"],
            title="DB Timeout",
            description="Pool exhausted",
            severity="Critical",
            error_category="Database",
            possible_root_cause="QueuePool limit",
        )
        with self.assertRaises(PermissionError):
            mark_incident_resolved(
                incident_id="inc-owned-by-a",
                user_id=user_b["id"],
                actual_resolution="User B hijack attempt",
                outcome="Should not touch User A row",
            )

        with get_connection() as conn:
            row_a = conn.execute(
                "SELECT status, actual_resolution FROM incidents WHERE id = ? AND user_id = ?",
                ("inc-owned-by-a", user_a["id"]),
            ).fetchone()
            self.assertEqual(row_a["status"], "investigating")
            self.assertIsNone(row_a["actual_resolution"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
