"""Google OAuth 2.0 + SQLite user provisioning and backend JWT authentication."""

from __future__ import annotations

import logging
import os
import re
import time
from functools import lru_cache
from pathlib import Path

import httpx
import jwt
from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError, PyJWKClient
from pydantic import BaseModel

from backend.database import get_user_by_id, upsert_google_user

logger = logging.getLogger(__name__)

_bearer_scheme = HTTPBearer(auto_error=False)

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_ISSUERS = {"https://accounts.google.com", "accounts.google.com"}
JWT_ALGORITHM = "HS256"
JWT_ISSUER = "incident-response-agent"
JWT_EXPIRY_SECONDS = 60 * 60 * 24  # 24 hours


class AuthenticatedUser(BaseModel):
    """Verified user identity extracted from backend JWT & SQL database."""

    user_id: str
    email: str | None = None
    full_name: str | None = None
    avatar_url: str | None = None
    status: str = "active"
    workspace_bank_id: str
    created_at: str | None = None
    last_login_at: str | None = None


def derive_user_bank_id(user_id: str) -> str:
    """Derive a deterministic, isolated Hindsight bank ID for a user."""
    sanitized = re.sub(r"[^a-z0-9-]", "-", user_id.lower()).strip("-")
    if not sanitized:
        sanitized = "default"
    return f"ira-u-{sanitized[:48]}"


@lru_cache(maxsize=2)
def _get_google_jwk_client() -> PyJWKClient:
    return PyJWKClient(GOOGLE_JWKS_URL, cache_keys=True, timeout=10)


def _get_jwt_secret() -> str:
    load_dotenv(ENV_PATH, override=True)
    secret = (os.getenv("JWT_SECRET_KEY") or "").strip()
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="JWT_SECRET_KEY is not configured on the backend.",
        )
    return secret


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_google_oauth_settings() -> tuple[str, str, list[str]]:
    """Return (client_id, client_secret, allowed_redirect_uris)."""
    load_dotenv(ENV_PATH, override=True)
    client_id = (os.getenv("GOOGLE_CLIENT_ID") or "").strip()
    client_secret = (os.getenv("GOOGLE_CLIENT_SECRET") or "").strip()
    configured_redirect = (os.getenv("GOOGLE_REDIRECT_URI") or "").strip()

    allowed = [
        "http://127.0.0.1:5173/auth/callback",
        "http://localhost:5173/auth/callback",
    ]
    if configured_redirect and configured_redirect not in allowed:
        allowed.append(configured_redirect)

    return client_id, client_secret, allowed


def verify_google_id_token(id_token: str, expected_client_id: str) -> dict[str, object]:
    """Verify Google's signed OIDC id_token against Google's JWKS."""
    try:
        signing_key = _get_google_jwk_client().get_signing_key_from_jwt(id_token)
        payload = jwt.decode(
            id_token,
            signing_key.key,
            algorithms=["RS256"],
            audience=expected_client_id,
            leeway=60,
            options={"require": ["exp", "sub", "email"]},
        )
        if payload.get("iss") not in GOOGLE_ISSUERS:
            raise _unauthorized("Invalid Google token issuer.")
        return payload
    except HTTPException:
        raise
    except InvalidTokenError as exc:
        raise _unauthorized(f"Invalid Google ID token: {exc}") from exc
    except Exception as exc:
        logger.warning("Google ID token verification error: %s", type(exc).__name__)
        raise _unauthorized("Failed to verify Google identity.") from exc


def exchange_google_code_and_login(
    *, code: str, redirect_uri: str
) -> tuple[str, AuthenticatedUser]:
    """Exchange Google OAuth authorization code, verify ID token, upsert SQL user, mint JWT."""
    client_id, client_secret, allowed_redirects = get_google_oauth_settings()
    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not configured.",
        )

    if redirect_uri not in allowed_redirects:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid redirect_uri for Google OAuth.",
        )

    try:
        with httpx.Client(timeout=15.0) as client:
            token_resp = client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to reach Google OAuth token endpoint: {exc}",
        ) from exc

    if token_resp.status_code != 200:
        err_body = token_resp.json() if token_resp.headers.get("content-type", "").startswith("application/json") else {}
        err_desc = err_body.get("error_description") or err_body.get("error") or "Token exchange failed."
        raise _unauthorized(f"Google OAuth rejected authorization code: {err_desc}")

    token_data = token_resp.json()
    id_token = token_data.get("id_token")
    if not id_token:
        raise _unauthorized("Google OAuth response missing id_token.")

    google_claims = verify_google_id_token(id_token, client_id)

    user_row = upsert_google_user(
        google_sub=str(google_claims["sub"]),
        email=str(google_claims["email"]),
        full_name=str(google_claims.get("name") or "") or None,
        avatar_url=str(google_claims.get("picture") or "") or None,
        workspace_bank_id_fn=derive_user_bank_id,
    )

    access_token = issue_backend_jwt(user_row)
    user_model = AuthenticatedUser(
        user_id=user_row["id"],
        email=user_row["email"],
        full_name=user_row["full_name"],
        avatar_url=user_row["avatar_url"],
        status=user_row["status"],
        workspace_bank_id=user_row["workspace_bank_id"],
        created_at=user_row["created_at"],
        last_login_at=user_row["last_login_at"],
    )
    return access_token, user_model


def issue_backend_jwt(user_row: dict[str, object]) -> str:
    """Issue a signed HS256 JWT for an authenticated SQL user."""
    secret = _get_jwt_secret()
    now = int(time.time())
    payload = {
        "sub": str(user_row["id"]),
        "email": user_row.get("email"),
        "name": user_row.get("full_name"),
        "bank_id": user_row.get("workspace_bank_id"),
        "iss": JWT_ISSUER,
        "iat": now,
        "exp": now + JWT_EXPIRY_SECONDS,
    }
    return jwt.encode(payload, secret, algorithm=JWT_ALGORITHM)


def verify_backend_jwt(token: str) -> AuthenticatedUser:
    """Verify backend JWT and confirm the user exists and is active in SQLite."""
    secret = _get_jwt_secret()
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[JWT_ALGORITHM],
            issuer=JWT_ISSUER,
            options={"require": ["exp", "sub", "iss"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise _unauthorized("Authentication session has expired.") from exc
    except InvalidTokenError as exc:
        raise _unauthorized(f"Invalid authentication token: {exc}") from exc

    user_id = str(payload.get("sub") or "").strip()
    if not user_id:
        raise _unauthorized("Token missing subject claim.")

    user_row = get_user_by_id(user_id)
    if not user_row or user_row.get("status") != "active":
        raise _unauthorized("User account not found or inactive.")

    return AuthenticatedUser(
        user_id=user_row["id"],
        email=user_row["email"],
        full_name=user_row["full_name"],
        avatar_url=user_row["avatar_url"],
        status=user_row["status"],
        workspace_bank_id=user_row["workspace_bank_id"],
        created_at=user_row["created_at"],
        last_login_at=user_row["last_login_at"],
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> AuthenticatedUser:
    """FastAPI dependency enforcing Bearer JWT authentication."""
    if credentials is None or not credentials.credentials:
        raise _unauthorized("Missing Bearer authentication token.")
    return verify_backend_jwt(credentials.credentials)
