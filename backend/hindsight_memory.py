"""Hindsight Cloud memory integration for the Incident Response Agent."""

from __future__ import annotations

import os
from collections.abc import Callable
from dataclasses import dataclass
from typing import TypeVar

from dotenv import load_dotenv
from hindsight_client import (
    Hindsight,
    RecallResponse,
    ReflectResponse,
    RetainResponse,
)


class HindsightConfigError(ValueError):
    """Raised when required Hindsight environment variables are missing."""


class HindsightMemoryError(RuntimeError):
    """Raised when a Hindsight Cloud API operation fails."""


@dataclass(frozen=True)
class HindsightConfig:
    """Configuration values loaded from environment variables."""

    api_key: str
    base_url: str
    bank_id: str


def load_hindsight_config() -> HindsightConfig:
    """Load and validate Hindsight configuration from .env / environment."""
    load_dotenv()

    api_key = (os.getenv("HINDSIGHT_API_KEY") or "").strip()
    base_url = (os.getenv("HINDSIGHT_BASE_URL") or "").strip()
    bank_id = (os.getenv("HINDSIGHT_BANK_ID") or "").strip()

    missing: list[str] = []
    if not api_key:
        missing.append("HINDSIGHT_API_KEY")
    if not base_url:
        missing.append("HINDSIGHT_BASE_URL")
    if not bank_id:
        missing.append("HINDSIGHT_BANK_ID")

    if missing:
        raise HindsightConfigError(
            "Missing required environment variable(s): " + ", ".join(missing)
        )

    return HindsightConfig(api_key=api_key, base_url=base_url, bank_id=bank_id)


def get_hindsight_client(config: HindsightConfig | None = None) -> Hindsight:
    """Create and return an authenticated Hindsight client."""
    cfg = config or load_hindsight_config()
    return Hindsight(base_url=cfg.base_url, api_key=cfg.api_key)


T = TypeVar("T")
_ENSURED_BANKS: set[str] = set()


def ensure_user_bank(
    bank_id: str,
    *,
    owner_label: str | None = None,
    client: Hindsight | None = None,
) -> None:
    """Ensure an isolated per-user Hindsight memory bank exists."""
    if bank_id in _ENSURED_BANKS:
        return

    cfg = load_hindsight_config()
    if bank_id == cfg.bank_id:
        _ENSURED_BANKS.add(bank_id)
        return

    def _ensure(c: Hindsight) -> None:
        try:
            c.get_bank_config(bank_id)
        except Exception:
            c.create_bank(
                bank_id=bank_id,
                name=f"Incident Response Workspace ({owner_label or bank_id})",
                mission="Isolated persistent incident response memory for an authenticated SRE user.",
            )
        _ENSURED_BANKS.add(bank_id)

    _execute_with_client(
        cfg,
        client,
        "ensure user memory bank",
        bank_id,
        _ensure,
    )


def _execute_with_client(
    cfg: HindsightConfig,
    client: Hindsight | None,
    operation_name: str,
    target_bank_id: str,
    operation: Callable[[Hindsight], T],
) -> T:
    """Run a Hindsight client operation, managing client lifecycle if needed."""
    try:
        if client is not None:
            return operation(client)
        with get_hindsight_client(cfg) as managed_client:
            return operation(managed_client)
    except HindsightConfigError:
        raise
    except Exception as exc:
        raise HindsightMemoryError(
            f"Failed to {operation_name} in bank '{target_bank_id}': {exc}"
        ) from exc


def retain_incident(
    content: str,
    *,
    context: str | None = None,
    metadata: dict[str, str] | None = None,
    tags: list[str] | None = None,
    document_id: str | None = None,
    bank_id: str | None = None,
    client: Hindsight | None = None,
) -> RetainResponse:
    """Store an incident memory in the configured Hindsight memory bank."""
    cfg = load_hindsight_config()
    target_bank_id = bank_id or cfg.bank_id

    return _execute_with_client(
        cfg,
        client,
        "retain incident memory",
        target_bank_id,
        lambda c: c.retain(
            bank_id=target_bank_id,
            content=content,
            context=context,
            metadata=metadata,
            tags=tags,
            document_id=document_id,
        ),
    )


def recall_incidents(
    query: str,
    *,
    budget: str = "mid",
    max_tokens: int = 4096,
    tags: list[str] | None = None,
    bank_id: str | None = None,
    client: Hindsight | None = None,
) -> RecallResponse:
    """Recall relevant incident memories from the configured Hindsight memory bank."""
    cfg = load_hindsight_config()
    target_bank_id = bank_id or cfg.bank_id

    return _execute_with_client(
        cfg,
        client,
        "recall incident memories",
        target_bank_id,
        lambda c: c.recall(
            bank_id=target_bank_id,
            query=query,
            budget=budget,
            max_tokens=max_tokens,
            tags=tags,
        ),
    )


def reflect_on_incidents(
    query: str,
    *,
    budget: str = "low",
    context: str | None = None,
    include_facts: bool = False,
    tags: list[str] | None = None,
    bank_id: str | None = None,
    client: Hindsight | None = None,
) -> ReflectResponse:
    """Reflect on stored incident memories to synthesize an answer."""
    cfg = load_hindsight_config()
    target_bank_id = bank_id or cfg.bank_id

    return _execute_with_client(
        cfg,
        client,
        "reflect on incident memories",
        target_bank_id,
        lambda c: c.reflect(
            bank_id=target_bank_id,
            query=query,
            budget=budget,
            context=context,
            include_facts=include_facts,
            tags=tags,
        ),
    )
