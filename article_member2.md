# Isolating Multi-User Incident Memories Using Hindsight Banks

The moment you open an incident response tool to multiple engineers, a shared memory store turns into a liability. If Engineer A pastes production stack traces from a payment gateway and Engineer B queries for "504 timeout," a naive shared vector store will happily hand Engineer A's outage history to Engineer B.

While building our incident triage platform with FastAPI, SQLite, Google OAuth 2.0, and [Hindsight](https://github.com/vectorize-io/hindsight), I owned the authentication and tenant-isolation boundary. The goal was straightforward: let anyone sign in with Google, give them persistent [agent memory](https://vectorize.io/what-is-agent-memory), and make cross-user data leakage structurally impossible.

## Why Tag Filtering Alone Was Not Enough

Our initial instinct was to keep a single memory bank (`incident-response-agent`) and attach a `user_id` tag to every `retain()` call, then filter on `recall()`.

That approach has two problems:
1. **Accidental omission:** One endpoint or helper forgetting to pass `tags_match="all_strict"` exposes another user's records.
2. **Observation bleeding:** Consolidated observations synthesized across a shared bank can still blend patterns from different tenants.

Instead, we moved isolation to the bank boundary itself. Every authenticated user gets a deterministic, isolated Hindsight bank (`ira-u-<user_id>`) derived on the backend from their verified identity—never from a request body.

## Verifying Google Identity and Minting Backend JWTs

On login, the React frontend sends the Google OAuth authorization code to `POST /api/auth/google/callback`. The backend exchanges the code directly with Google's token endpoint and verifies the returned `id_token` against Google's public JWKS:

```python
# backend/auth.py
def verify_google_id_token(id_token: str, expected_client_id: str) -> dict[str, object]:
    """Verify Google's signed OIDC id_token against Google's JWKS."""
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
```

One painful real-world bug we hit during testing: Windows machines with even a 2-second clock drift rejected valid Google tokens with `Invalid Google ID token: The token is not yet valid (iat)`. Adding `leeway=60` fixed the false rejections immediately without weakening signature, audience, or issuer checks.

Once verified, we upsert the user in SQLite (`users` table) and issue a signed HS256 backend JWT. Every protected endpoint (`/api/incidents/analyze`, `/api/incidents/resolve`, `/api/incidents/history`, `/api/incidents/health`) depends on `get_current_user`, which re-validates the JWT and checks that the user's SQLite account is active.

## Provisioning Per-User Hindsight Banks on Demand

Because Hindsight supports creating and querying distinct memory banks via its Python SDK (`create_bank`, `get_bank_config`), provisioning a tenant workspace takes one idempotent helper in `backend/hindsight_memory.py`:

```python
# backend/hindsight_memory.py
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
```

Using an in-process `_ENSURED_BANKS` cache avoids redundant `get_bank_config` round-trips after a user's first request in a worker process. You can read more about bank configuration in the [Hindsight docs](https://hindsight.vectorize.io/).

## Enforcing Ownership in SQLite Too

Memory isolation is only half the story if relational records can be overwritten across tenants. In `backend/database.py`, `incidents` stores a foreign key to `users(id)`. When an engineer submits a resolution, `mark_incident_resolved` checks who owns that `incident_id` before touching the row:

```python
# backend/database.py
existing = conn.execute(
    "SELECT user_id FROM incidents WHERE id = ?",
    (incident_id,),
).fetchone()

if existing and existing["user_id"] != user_id:
    raise PermissionError("You do not have permission to modify this incident.")
```

Our unit tests caught a subtle edge case here: originally we queried `WHERE id = ? AND user_id = ?`, which returned `None` when User B tried to resolve User A's `incident_id`, and then fell through to an `INSERT` that crashed with `sqlite3.IntegrityError: UNIQUE constraint failed`. Checking `SELECT user_id` first turned that 500 crash into a clean `403 Forbidden`.

## Before and After: Shared Bank vs. Per-User Banks

**Before:** With a single shared bank, User A's resolved `QueuePool` outage (`inc-owned-by-a`) appeared in User B's `/api/incidents/history` results, and any user could accidentally pollute another team's memory timeline.

**After:** User A (`ira-u-<user_a>`) and User B (`ira-u-<user_b>`) hit completely separate Hindsight banks. User B's recall returns zero records from User A's workspace, while User A's verified fixes remain immediately recallable for User A's future outages.

## Lessons Learned

1. **Derive tenant IDs from verified JWT claims, never from request payloads:** `get_current_user` computes `workspace_bank_id` server-side from `sub`.
2. **Expect clock skew in OIDC:** Always configure `leeway` when verifying third-party `id_token` `iat` and `exp` claims.
3. **Separate "not found" from "belongs to another user":** Querying by primary key and checking `row["user_id"] != user_id` prevents `UNIQUE` constraint crashes and enforces `403` cleanly.
4. **Isolate at the bank level in Hindsight:** Separate banks are simpler to reason about and audit than tag-based filtering on a shared pool.

The full implementation is available in our [GitHub repository](https://github.com/akshaymatlapelly/Incident-Response-Agent).
