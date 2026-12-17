"""Incident Response Agent workflow orchestrating Hindsight memory and Groq analysis."""

from __future__ import annotations

import logging
import uuid
from typing import Any

from pydantic import BaseModel, Field

from backend.hindsight_memory import (
    HindsightConfigError,
    HindsightMemoryError,
    ensure_user_bank,
    recall_incidents,
    retain_incident,
)
from backend.incident_analyzer import (
    IncidentAnalysis,
    analyze_with_groq,
    extract_error_signals,
    sanitize_logs,
)

logger = logging.getLogger(__name__)


class InvalidIncidentInputError(ValueError):
    """Raised when incoming incident payload is empty or malformed."""


class HistoricalIncidentItem(BaseModel):
    """A single historical memory item retrieved from Hindsight."""

    id: str
    text: str
    type: str | None = None
    context: str | None = None


class AnalyzeIncidentResult(BaseModel):
    """Full response returned after analyzing a production incident."""

    incident_id: str
    analysis: IncidentAnalysis
    memory_status: str
    recalled_count: int
    recalled_memories: list[HistoricalIncidentItem] = Field(default_factory=list)
    memory_warning: str | None = None
    requires_human_approval: bool = True
    retained_to_memory: bool = False


class ResolveIncidentResult(BaseModel):
    """Result returned after retaining a verified incident resolution."""

    incident_id: str
    retained: bool
    bank_id: str | None = None
    items_count: int | None = None
    message: str


def _validate_non_empty(value: str, field_name: str) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        raise InvalidIncidentInputError(f"Field '{field_name}' must not be empty.")
    return cleaned


def analyze_incident(
    *,
    title: str,
    description: str,
    logs: str,
    recall_budget: str = "mid",
    user_id: str | None = None,
    bank_id: str | None = None,
) -> AnalyzeIncidentResult:
    """Run Steps A-F: validate, extract signals, recall Hindsight, and analyze with Groq.

    Unverified AI analyses are never automatically retained in Hindsight.
    """
    clean_title = _validate_non_empty(title, "title")
    clean_description = _validate_non_empty(description, "description")
    clean_logs = _validate_non_empty(logs, "logs")

    sanitized_logs = sanitize_logs(clean_logs)
    incident_id = f"inc-{uuid.uuid4().hex[:8]}"

    # Step B: Extract important error signals for semantic memory search.
    search_query = extract_error_signals(clean_title, clean_description, sanitized_logs)

    # Step C: Recall similar historical incidents from Hindsight Cloud.
    recalled_items: list[HistoricalIncidentItem] = []
    memory_texts: list[str] = []
    memory_status = "ok"
    memory_warning: str | None = None

    try:
        if bank_id:
            ensure_user_bank(bank_id, owner_label=user_id)
        recall_resp = recall_incidents(
            search_query,
            budget=recall_budget,
            bank_id=bank_id,
        )
        for item in recall_resp.results or []:
            text = (item.text or "").strip()
            if not text:
                continue
            recalled_items.append(
                HistoricalIncidentItem(
                    id=str(item.id),
                    text=text,
                    type=item.type,
                    context=item.context,
                )
            )
            memory_texts.append(text)
    except (HindsightConfigError, HindsightMemoryError) as exc:
        memory_status = "unavailable"
        memory_warning = f"Hindsight recall unavailable: {exc}"
        logger.warning("Proceeding without historical memory: %s", exc)

    # Steps D & E: Analyze current evidence + historical experience using Groq.
    analysis = analyze_with_groq(
        title=clean_title,
        description=clean_description,
        logs=sanitized_logs,
        historical_memories=memory_texts,
    )

    # Step F: Return analysis for human engineer review (retained_to_memory=False).
    return AnalyzeIncidentResult(
        incident_id=incident_id,
        analysis=analysis,
        memory_status=memory_status,
        recalled_count=len(recalled_items),
        recalled_memories=recalled_items,
        memory_warning=memory_warning,
        requires_human_approval=True,
        retained_to_memory=False,
    )


def resolve_incident(
    *,
    incident_id: str,
    actual_resolution: str,
    outcome: str,
    incident_title: str | None = None,
    root_cause: str | None = None,
    lessons_learned: list[str] | None = None,
    user_id: str | None = None,
    bank_id: str | None = None,
) -> ResolveIncidentResult:
    """Step G: Persist engineer-verified incident resolution and lessons to Hindsight."""
    clean_id = _validate_non_empty(incident_id, "incident_id")
    clean_resolution = sanitize_logs(_validate_non_empty(actual_resolution, "actual_resolution"))
    clean_outcome = sanitize_logs(_validate_non_empty(outcome, "outcome"))

    lines = [f"Incident ID: {clean_id}"]
    if incident_title and incident_title.strip():
        lines.append(f"Incident: {sanitize_logs(incident_title.strip())}")
    if root_cause and root_cause.strip():
        lines.append(f"Verified root cause: {sanitize_logs(root_cause.strip())}")
    lines.append(f"Resolution: {clean_resolution}")
    lines.append(f"Outcome: {clean_outcome}")
    if lessons_learned:
        cleaned_lessons = [sanitize_logs(item.strip()) for item in lessons_learned if item.strip()]
        if cleaned_lessons:
            lines.append("Lessons learned: " + "; ".join(cleaned_lessons))

    memory_content = "\n".join(lines)

    if bank_id:
        ensure_user_bank(bank_id, owner_label=user_id)

    metadata: dict[str, str] = {"incident_id": clean_id, "status": "resolved"}
    if user_id:
        metadata["user_id"] = user_id

    retain_resp = retain_incident(
        memory_content,
        context=f"verified-incident:{clean_id}",
        document_id=clean_id,
        metadata=metadata,
        tags=["incident", "verified-resolution"],
        bank_id=bank_id,
    )

    return ResolveIncidentResult(
        incident_id=clean_id,
        retained=bool(retain_resp.success),
        bank_id=retain_resp.bank_id,
        items_count=retain_resp.items_count,
        message="Verified incident resolution saved to Hindsight memory.",
    )


def get_incident_history(
    *,
    query: str = "production incident root cause resolution",
    budget: str = "mid",
    user_id: str | None = None,
    bank_id: str | None = None,
) -> list[HistoricalIncidentItem]:
    """Retrieve relevant historical incident memories from Hindsight Cloud."""
    clean_query = _validate_non_empty(query, "query")
    if bank_id:
        ensure_user_bank(bank_id, owner_label=user_id)
    recall_resp = recall_incidents(clean_query, budget=budget, bank_id=bank_id)
    items: list[HistoricalIncidentItem] = []
    for item in recall_resp.results or []:
        text = (item.text or "").strip()
        if not text:
            continue
        items.append(
            HistoricalIncidentItem(
                id=str(item.id),
                text=text,
                type=item.type,
                context=item.context,
            )
        )
    return items
