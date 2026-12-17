"""Groq-powered incident analysis engine with log sanitization and structured output."""

from __future__ import annotations

import json
import logging
import os
import re
import time
from dataclasses import dataclass
from typing import Any, Literal

from dotenv import load_dotenv
from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    Groq,
    InternalServerError,
    RateLimitError,
)
from pydantic import BaseModel, Field, ValidationError

logger = logging.getLogger(__name__)

DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"

# Patterns for redacting sensitive credentials from logs before LLM or memory calls.
_SECRET_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*"), r"\1[REDACTED]"),
    (re.compile(r"\b(?:hsk|gsk|sk|ghp|xoxb|xoxp)_[A-Za-z0-9_\-]{8,}\b"), "[REDACTED_KEY]"),
    (re.compile(r"\bsk-[A-Za-z0-9_\-]{12,}\b"), "[REDACTED_KEY]"),
    (
        re.compile(r"(?i)\b([A-Za-z0-9_]*(?:api[_-]?key|password|passwd|secret|token|authorization))\s*[:=]\s*['\"]?([^\s'\",;]+)['\"]?"),
        r"\1=[REDACTED]",
    ),
]

_ERROR_LINE_PATTERN = re.compile(
    r"(?i)\b(error|fatal|critical|exception|traceback|timeout|timed out|refused|exhausted|oom|5\d{2}|failed|panic)\b"
)


class GroqConfigError(ValueError):
    """Raised when required Groq configuration is missing."""


class GroqAnalysisError(RuntimeError):
    """Raised when Groq incident analysis fails."""


@dataclass(frozen=True)
class GroqConfig:
    """Groq API configuration loaded from environment variables."""

    api_key: str
    model: str = DEFAULT_GROQ_MODEL


class IncidentAnalysis(BaseModel):
    """Structured incident analysis produced by Groq AI."""

    incident_title: str = Field(..., min_length=1)
    severity: Literal["Critical", "High", "Medium", "Low"]
    error_category: str = Field(..., min_length=1)
    possible_root_cause: str = Field(..., min_length=1)
    confirmed_facts: list[str] = Field(default_factory=list)
    hypotheses: list[str] = Field(default_factory=list)
    supporting_evidence: list[str] = Field(default_factory=list)
    recommended_troubleshooting_steps: list[str] = Field(default_factory=list)
    suggested_resolution: str = Field(..., min_length=1)
    confidence_level: Literal["High", "Medium", "Low"]
    related_historical_incidents: list[str] = Field(default_factory=list)
    lessons_learned: list[str] = Field(default_factory=list)


def load_groq_config() -> GroqConfig:
    """Load and validate Groq configuration from .env / environment."""
    load_dotenv()
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    model = (os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL).strip()

    if not api_key:
        raise GroqConfigError("Missing required environment variable: GROQ_API_KEY")

    return GroqConfig(api_key=api_key, model=model)


def get_groq_client(config: GroqConfig | None = None) -> Groq:
    """Create and return an authenticated Groq client."""
    cfg = config or load_groq_config()
    return Groq(api_key=cfg.api_key, timeout=60.0, max_retries=2)


def sanitize_logs(logs: str) -> str:
    """Redact potential API keys, tokens, and passwords from log text."""
    sanitized = logs
    for pattern, replacement in _SECRET_PATTERNS:
        sanitized = pattern.sub(replacement, sanitized)
    return sanitized


def extract_error_signals(title: str, description: str, logs: str, max_lines: int = 12) -> str:
    """Extract key error signals from logs and metadata to build a memory search query."""
    matched_lines: list[str] = []
    for raw_line in logs.splitlines():
        line = raw_line.strip()
        if line and _ERROR_LINE_PATTERN.search(line):
            matched_lines.append(line[:200])
            if len(matched_lines) >= max_lines:
                break

    parts = [title.strip(), description.strip()]
    if matched_lines:
        parts.append("Key log signals: " + " | ".join(matched_lines))
    return "\n".join(part for part in parts if part)


def _extract_json_payload(raw_text: str) -> dict[str, Any]:
    """Parse JSON from model output, handling fenced code blocks if present."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise GroqAnalysisError("Model response did not contain valid JSON.")
        try:
            parsed = json.loads(text[start : end + 1])
        except json.JSONDecodeError as exc:
            raise GroqAnalysisError(f"Failed to parse model JSON output: {exc}") from exc

    if not isinstance(parsed, dict):
        raise GroqAnalysisError("Model JSON output must be a JSON object.")
    return parsed


def _build_system_prompt() -> str:
    return (
        "You are a senior Site Reliability Engineer (SRE) and incident response specialist.\n"
        "Analyze the current production incident, its sanitized logs, and any recalled historical "
        "incidents from persistent memory.\n\n"
        "CRITICAL RULES:\n"
        "1. Distinguish confirmed facts directly observed in the logs from hypotheses.\n"
        "2. Never claim a root cause is confirmed unless the logs provide direct proof.\n"
        "3. Never recommend automatic execution of destructive commands; frame all remediation "
        "steps as suggestions requiring human engineer approval.\n"
        "4. Incorporate relevant historical incidents if they match the symptoms, and note "
        "lessons learned.\n"
        "5. Respond ONLY with a valid JSON object matching this exact schema:\n"
        "{\n"
        '  "incident_title": "string",\n'
        '  "severity": "Critical" | "High" | "Medium" | "Low",\n'
        '  "error_category": "string",\n'
        '  "possible_root_cause": "string (clearly state confirmed vs hypothesized)",\n'
        '  "confirmed_facts": ["string"],\n'
        '  "hypotheses": ["string"],\n'
        '  "supporting_evidence": ["exact log lines or observations"],\n'
        '  "recommended_troubleshooting_steps": ["safe read-only or human-approved steps"],\n'
        '  "suggested_resolution": "string (requires human approval before applying)",\n'
        '  "confidence_level": "High" | "Medium" | "Low",\n'
        '  "related_historical_incidents": ["summaries of relevant past incidents, or empty"],\n'
        '  "lessons_learned": ["actionable preventive takeaways"]\n'
        "}"
    )


def analyze_with_groq(
    *,
    title: str,
    description: str,
    logs: str,
    historical_memories: list[str] | None = None,
    client: Groq | None = None,
    max_attempts: int = 3,
) -> IncidentAnalysis:
    """Analyze an incident using Groq and return a validated IncidentAnalysis."""
    cfg = load_groq_config()
    groq_client = client or get_groq_client(cfg)

    memories_block = (
        "\n".join(f"- {m}" for m in historical_memories)
        if historical_memories
        else "No prior matching incidents found in Hindsight memory."
    )

    user_prompt = (
        f"Incident Title: {title}\n"
        f"Description: {description}\n\n"
        f"Sanitized Logs:\n{logs}\n\n"
        f"Recalled Historical Incidents (Hindsight Memory):\n{memories_block}"
    )

    last_error: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            completion = groq_client.chat.completions.create(
                model=cfg.model,
                temperature=0.2,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": _build_system_prompt()},
                    {"role": "user", "content": user_prompt},
                ],
            )
            content = completion.choices[0].message.content or ""
            payload = _extract_json_payload(content)
            return IncidentAnalysis.model_validate(payload)
        except AuthenticationError as exc:
            raise GroqAnalysisError(
                "Groq authentication failed. Verify GROQ_API_KEY in .env."
            ) from exc
        except (APIConnectionError, APITimeoutError, RateLimitError, InternalServerError) as exc:
            last_error = exc
            logger.warning(
                "Transient Groq API error on attempt %d/%d: %s",
                attempt,
                max_attempts,
                type(exc).__name__,
            )
            if attempt < max_attempts:
                time.sleep(1.5 * attempt)
        except (APIStatusError, ValidationError, GroqAnalysisError) as exc:
            raise GroqAnalysisError(f"Groq incident analysis failed: {exc}") from exc
        except Exception as exc:
            raise GroqAnalysisError(f"Unexpected Groq analysis failure: {exc}") from exc

    raise GroqAnalysisError(
        f"Groq API failed after {max_attempts} attempts: {last_error}"
    ) from last_error
