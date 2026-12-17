# Why I Never Auto-Save LLM Guesses to Hindsight

The fastest way to ruin an incident response agent is to let it remember its own hallucinations. If an LLM guesses that a 504 gateway timeout was caused by DNS flakiness, and your pipeline automatically writes that guess into long-term memory, your agent will confidently misdiagnose every future database pool exhaustion with the same wrong answer.

When I built an incident triage system backed by FastAPI, Groq, SQLite, and [Hindsight](https://github.com/vectorize-io/hindsight), I made a strict rule on day one: **an AI analysis is never allowed to write to memory**. Only an engineer, after verifying the fix in production, can promote an incident into persistent memory.

Here is how the architecture works, why human-gated retention matters, and what I learned wiring [agent memory](https://vectorize.io/what-is-agent-memory) into a real production triage loop.

## How the Incident Triage Pipeline Hangs Together

Most log-analysis wrappers are stateless. You paste a stack trace, the model summarizes it, and the moment the HTTP request finishes, everything learned from that outage evaporates. Next Tuesday, when the exact same service falls over at 3 a.m., the model starts from zero.

I wanted a closed-loop workflow where past outages inform current triage without turning the memory bank into a junk drawer of unverified guesses:

1. **Sanitize and extract signals:** Strip credentials from raw logs and pull out error/timeout lines to form a focused semantic search query.
2. **Recall from Hindsight:** Query the user's isolated Hindsight memory bank for similar past incidents, root causes, and observations.
3. **Analyze with strict separation:** Pass both the sanitized logs and recalled memories to Groq (`openai/gpt-oss-120b`), forcing the JSON schema to separate `confirmed_facts` observed in logs from `hypotheses`.
4. **Gate retention behind human approval:** Return the analysis with `retained_to_memory=False` and `requires_human_approval=True`. Nothing is persisted to Hindsight until the engineer submits the verified root cause, actual resolution, and observed outcome.

## The Poisoned-Memory Problem

Early on, it is tempting to wire `retain()` directly at the end of `analyze()`. It feels seamless—every incident automatically enriches your memory store.

In practice, that creates a feedback loop where bad guesses compound. Production logs are messy and often incomplete. During a `QueuePool` exhaustion, the first log lines you see might be `504 Gateway Timeout` at the ingress proxy. Without seeing the database metrics yet, an LLM might hypothesize an upstream network blip.

If that hypothesis gets retained as a `world` fact, the next time `recall()` runs on a `504 Gateway Timeout`, Hindsight will faithfully surface the poisoned record. Now the model's context window contains a plausible-sounding but completely false precedent.

To prevent this, `analyze_incident` in `backend/agent.py` only reads from Hindsight (`recall_incidents`) and explicitly refuses to write:

```python
# backend/agent.py (Steps C–F: read-only memory during analysis)
recall_resp = recall_incidents(
    search_query,
    budget=recall_budget,
    bank_id=bank_id,
)

analysis = analyze_with_groq(
    title=clean_title,
    description=clean_description,
    logs=sanitized_logs,
    historical_memories=memory_texts,
)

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
```

Retention only happens in a separate endpoint (`POST /api/incidents/resolve`) when an engineer confirms what actually fixed the outage:

```python
# backend/agent.py (Step G: engineer-verified retention)
retain_resp = retain_incident(
    memory_content,
    context=f"verified-incident:{clean_id}",
    document_id=clean_id,
    metadata=metadata,
    tags=["incident", "verified-resolution"],
    bank_id=bank_id,
)
```

That single boundary—splitting `analyze` (read-only recall) from `resolve` (human-approved retain)—kept the memory bank clean.

## Extracting Signals and Redacting Secrets First

Raw production logs are terrible search queries. If you send 400 lines of `INFO` startup noise and healthcheck pings into a semantic search, you dilute the signal. Worse, production logs routinely leak bearer tokens, API keys, and database passwords.

Before touching Hindsight or Groq, `backend/incident_analyzer.py` runs two lightweight passes:

```python
def sanitize_logs(logs: str) -> str:
    """Redact potential API keys, tokens, and passwords from log text."""
    sanitized = logs
    for pattern, replacement in _SECRET_PATTERNS:
        sanitized = pattern.sub(replacement, sanitized)
    return sanitized
```

One subtle bug caught by my unit tests: my initial regex used `\b(password|secret|token)` which failed to match `db_password=supersecret` because `_` is a word character. Updating the pattern to `\b([A-Za-z0-9_]*(?:api[_-]?key|password|passwd|secret|token|authorization))` fixed prefixed credential keys before anything left the backend.

After redaction, `extract_error_signals` pulls up to 12 lines matching `ERROR`, `CRITICAL`, `TimeoutError`, `exhausted`, or `5xx` statuses and combines them with the incident title and description. That gives the [Hindsight docs](https://hindsight.vectorize.io/) `recall()` API a dense, high-signal query instead of raw log noise.

## Isolating Memories Per User With Hindsight Banks

Once multiple engineers use the same platform via Google OAuth, a shared global memory bank becomes a privacy and data-leakage risk. Engineer A's production logs and postmortems should never appear in Engineer B's recall results.

Instead of filtering a shared bank client-side—which is fragile and easy to get wrong—I used Hindsight's native multi-bank support. Each authenticated user's verified `sub` claim from our SQLite `users` table maps deterministically to an isolated bank ID (`ira-u-<user_id>`). Before any `recall` or `retain`, `ensure_user_bank` checks if the bank exists and provisions it if needed:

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

On the relational side, SQLite enforces `FOREIGN KEY (user_id) REFERENCES users(id)` and checks row ownership before allowing updates, returning HTTP `403` if one user attempts to resolve another user's incident ID.

## Before and After: A Real Connection Pool Outage

To see why persistent memory changes incident triage, look at what happens on a classic `QueuePool` exhaustion:

```text
2026-12-16T10:01:02Z ERROR db.pool: TimeoutError: QueuePool limit of size 20 overflow 10 reached
2026-12-16T10:01:03Z ERROR api.gateway: Upstream request to /api/v1/orders failed with 504 Gateway Timeout
2026-12-16T10:01:05Z WARN db.health: Active connections=30, waiting_requests=48
```

**Without Hindsight memory:** The model correctly identifies `QueuePool` exhaustion from the logs, lists generic troubleshooting steps (check slow queries, inspect pool size), and proposes a generic fix. It has no idea what worked in this specific service last month.

**With Hindsight memory:** `recall()` returns prior `world` facts and consolidated `observation` memories from the user's bank—such as *"Increased database connection pool and restarted the service to resolve high latency"* and *"API latency returned to normal levels following service restart and connection pool adjustment."*

The model surfaces those historical records directly inside `related_historical_incidents` and `lessons_learned`, giving the on-call engineer immediate confidence about what actually resolved the same symptom in their own stack—while still keeping `confirmed_facts` strictly grounded in the current logs.

## Lessons Learned

1. **Separate `analyze` from `retain`:** Never let an unverified LLM output write to long-term memory. Human-in-the-loop confirmation is cheap compared to cleaning poisoned memories.
2. **Enforce structured separation in the prompt:** Requiring `confirmed_facts` (must appear verbatim in logs) alongside `hypotheses` prevents the model from presenting guesses as observed evidence.
3. **Treat log sanitization as a prerequisite, not an afterthought:** Redact prefixed secrets (`db_password=...`, `hsk_...`, `Bearer ...`) before sending logs to either an LLM or a memory store.
4. **Isolate tenants at the bank boundary:** Provisioning per-user Hindsight banks (`create_bank`) is far cleaner and safer than trying to filter a single shared memory bank with tags.
5. **Design for graceful degradation:** If Hindsight recall hits a transient timeout, the analyzer logs `memory_status="unavailable"` and still completes log analysis with Groq rather than blocking an on-call engineer during an active outage.

You can explore the Hindsight SDK and server architecture in the [Hindsight GitHub repository](https://github.com/vectorize-io/hindsight) or check out the full source code for this incident response agent on [GitHub](https://github.com/akshaymatlapelly/Incident-Response-Agent).
