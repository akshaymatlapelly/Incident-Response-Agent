"""FastAPI application for the Incident Response Agent."""

from __future__ import annotations

import logging
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from backend.auth import (
    AuthenticatedUser,
    exchange_google_code_and_login,
    get_current_user,
    get_google_oauth_settings,
)
from backend.database import (
    init_db,
    mark_incident_resolved,
    record_analyzed_incident,
)
from backend.agent import (
    AnalyzeIncidentResult,
    HistoricalIncidentItem,
    InvalidIncidentInputError,
    ResolveIncidentResult,
    analyze_incident,
    get_incident_history,
    resolve_incident,
)
from backend.hindsight_memory import (
    HindsightConfigError,
    HindsightMemoryError,
    load_hindsight_config,
)
from backend.incident_analyzer import (
    DEFAULT_GROQ_MODEL,
    GroqAnalysisError,
    GroqConfigError,
    load_groq_config,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Incident Response Agent API",
    description="AI-powered incident analysis using Groq and Hindsight Cloud persistent memory.",
    version="0.3.0",
)

init_db()


class GoogleCallbackRequest(BaseModel):
    """Request body for POST /api/auth/google/callback."""

    code: str = Field(..., min_length=1)
    redirect_uri: str = Field(..., min_length=1)


class GoogleAuthResponse(BaseModel):
    """Response body after successful Google OAuth login/registration."""

    access_token: str
    token_type: str = "bearer"
    user: AuthenticatedUser


class GoogleConfigResponse(BaseModel):
    """Public Google OAuth client configuration (never exposes client secret)."""

    configured: bool
    client_id: str | None = None


class AnalyzeIncidentRequest(BaseModel):
    """Request body for POST /api/incidents/analyze."""

    title: str = Field(..., min_length=1, max_length=300)
    description: str = Field(..., min_length=1, max_length=5000)
    logs: str = Field(..., min_length=1, max_length=50000)
    recall_budget: Literal["low", "mid", "high"] = "mid"

    @field_validator("title", "description", "logs")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Field must not be empty or whitespace only.")
        return value


class ResolveIncidentRequest(BaseModel):
    """Request body for POST /api/incidents/resolve."""

    incident_id: str = Field(..., min_length=1, max_length=120)
    actual_resolution: str = Field(..., min_length=1, max_length=5000)
    outcome: str = Field(..., min_length=1, max_length=5000)
    incident_title: str | None = Field(default=None, max_length=300)
    root_cause: str | None = Field(default=None, max_length=2000)
    lessons_learned: list[str] = Field(default_factory=list)

    @field_validator("incident_id", "actual_resolution", "outcome")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Field must not be empty or whitespace only.")
        return value


class HistoryResponse(BaseModel):
    """Response body for GET /api/incidents/history."""

    query: str
    count: int
    items: list[HistoricalIncidentItem]


class HealthResponse(BaseModel):
    """Response body for GET /api/incidents/health."""

    status: str
    groq_configured: bool
    groq_model: str
    hindsight_configured: bool
    hindsight_base_url: str | None = None
    hindsight_bank_id: str | None = None


@app.get("/api/health/ping")
def public_ping() -> dict[str, str]:
    """Public liveness check without exposing internal system configuration."""
    return {"status": "ok"}


@app.get("/api/auth/google/config", response_model=GoogleConfigResponse)
def google_oauth_config() -> GoogleConfigResponse:
    """Return public Google OAuth client_id availability."""
    client_id, client_secret, _ = get_google_oauth_settings()
    configured = bool(client_id and client_secret)
    return GoogleConfigResponse(
        configured=configured,
        client_id=client_id if configured else None,
    )


@app.post("/api/auth/google/callback", response_model=GoogleAuthResponse)
def google_oauth_callback(payload: GoogleCallbackRequest) -> GoogleAuthResponse:
    """Exchange Google OAuth code, provision/update SQL user, and issue JWT."""
    access_token, user = exchange_google_code_and_login(
        code=payload.code.strip(),
        redirect_uri=payload.redirect_uri.strip(),
    )
    return GoogleAuthResponse(access_token=access_token, user=user)


@app.get("/api/auth/me", response_model=AuthenticatedUser)
def auth_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Return the verified user profile and isolated workspace bank ID."""
    return current_user


@app.get("/api/incidents/health", response_model=HealthResponse)
def health_check(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> HealthResponse:
    """Check application health and configuration status without exposing secrets."""
    groq_ok = False
    groq_model = DEFAULT_GROQ_MODEL
    try:
        groq_cfg = load_groq_config()
        groq_ok = True
        groq_model = groq_cfg.model
    except GroqConfigError:
        groq_ok = False

    hindsight_ok = False
    hindsight_base_url: str | None = None
    hindsight_bank_id: str | None = None
    try:
        hs_cfg = load_hindsight_config()
        hindsight_ok = True
        hindsight_base_url = hs_cfg.base_url
        hindsight_bank_id = current_user.workspace_bank_id or hs_cfg.bank_id
    except HindsightConfigError:
        hindsight_ok = False

    overall_status = "healthy" if (groq_ok and hindsight_ok) else "degraded"
    return HealthResponse(
        status=overall_status,
        groq_configured=groq_ok,
        groq_model=groq_model,
        hindsight_configured=hindsight_ok,
        hindsight_base_url=hindsight_base_url,
        hindsight_bank_id=hindsight_bank_id,
    )


@app.post("/api/incidents/analyze", response_model=AnalyzeIncidentResult)
def analyze_incident_endpoint(
    payload: AnalyzeIncidentRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AnalyzeIncidentResult:
    """Analyze a production incident using isolated Hindsight memory and Groq AI."""
    logger.info(
        "Analyzing incident for user=%s: %s",
        current_user.user_id,
        payload.title.strip()[:80],
    )
    try:
        result = analyze_incident(
            title=payload.title,
            description=payload.description,
            logs=payload.logs,
            recall_budget=payload.recall_budget,
            user_id=current_user.user_id,
            bank_id=current_user.workspace_bank_id,
        )
        record_analyzed_incident(
            incident_id=result.incident_id,
            user_id=current_user.user_id,
            title=payload.title.strip(),
            description=payload.description.strip(),
            severity=result.analysis.severity,
            error_category=result.analysis.error_category,
            possible_root_cause=result.analysis.possible_root_cause,
        )
        return result
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except InvalidIncidentInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except GroqConfigError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except GroqAnalysisError as exc:
        logger.error("Groq analysis error: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/incidents/resolve", response_model=ResolveIncidentResult)
def resolve_incident_endpoint(
    payload: ResolveIncidentRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ResolveIncidentResult:
    """Persist an engineer-verified incident resolution to the user's Hindsight bank."""
    logger.info(
        "Recording verified resolution for user=%s incident_id=%s",
        current_user.user_id,
        payload.incident_id.strip(),
    )
    try:
        result = resolve_incident(
            incident_id=payload.incident_id,
            actual_resolution=payload.actual_resolution,
            outcome=payload.outcome,
            incident_title=payload.incident_title,
            root_cause=payload.root_cause,
            lessons_learned=payload.lessons_learned,
            user_id=current_user.user_id,
            bank_id=current_user.workspace_bank_id,
        )
        mark_incident_resolved(
            incident_id=payload.incident_id.strip(),
            user_id=current_user.user_id,
            actual_resolution=payload.actual_resolution.strip(),
            outcome=payload.outcome.strip(),
            root_cause=payload.root_cause.strip() if payload.root_cause else None,
            retained_to_memory=result.retained,
        )
        return result
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except InvalidIncidentInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except HindsightConfigError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except HindsightMemoryError as exc:
        logger.error("Hindsight retain error: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/incidents/history", response_model=HistoryResponse)
def incident_history_endpoint(
    query: str = Query(
        default="production incident root cause resolution",
        min_length=1,
        max_length=500,
    ),
    budget: Literal["low", "mid", "high"] = Query(default="mid"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> HistoryResponse:
    """Retrieve historical incident memories from the authenticated user's Hindsight bank."""
    try:
        items = get_incident_history(
            query=query,
            budget=budget,
            user_id=current_user.user_id,
            bank_id=current_user.workspace_bank_id,
        )
        return HistoryResponse(query=query, count=len(items), items=items)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except InvalidIncidentInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except HindsightConfigError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except HindsightMemoryError as exc:
        logger.error("Hindsight recall error: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc
