# How Hindsight Turns Noisy Stack Traces Into Triage Context

Dumping 300 lines of raw production logs into a semantic search query is a great way to get useless results. Half of those lines are `INFO` healthchecks, timestamps, and request IDs—and the other half might contain bearer tokens or database passwords you definitely do not want stored in an external memory service.

I worked on the log-ingestion, sanitization, and Groq analysis pipeline for our incident response platform, sitting right in front of [Hindsight](https://github.com/vectorize-io/hindsight). Here is how we turned messy logs into clean [agent memory](https://vectorize.io/what-is-agent-memory) queries without leaking secrets or letting the LLM pass guesses off as facts.

## Step 1: Redact Secrets Before Anything Leaves the Server

Production stack traces routinely capture `Authorization: Bearer ...` headers, API keys, and connection-string passwords. Before a single character is sent to Hindsight `recall()` or Groq, `sanitize_logs` in `backend/incident_analyzer.py` scrubs common credential patterns:

```python
# backend/incident_analyzer.py
_SECRET_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*"), r"\1[REDACTED]"),
    (re.compile(r"\b(?:hsk|gsk|sk|ghp|xoxb|xoxp)_[A-Za-z0-9_\-]{8,}\b"), "[REDACTED_KEY]"),
    (re.compile(r"\bsk-[A-Za-z0-9_\-]{12,}\b"), "[REDACTED_KEY]"),
    (
        re.compile(r"(?i)\b([A-Za-z0-9_]*(?:api[_-]?key|password|passwd|secret|token|authorization))\s*[:=]\s*['\"]?([^\s'\",;]+)['\"]?"),
        r"\1=[REDACTED]",
    ),
]
```

That fourth regex taught me a quick lesson. My first draft used `\b(api[_-]?key|password|...)`, which failed our unit test for `db_password=supersecret` because `_` is a word character—so there is no word boundary `\b` between `db_` and `password`. Prefixing `[A-Za-z0-9_]*` inside the capture group fixed prefixed keys like `db_password` and `redis_token` immediately.

## Step 2: Extract High-Signal Error Lines for Hindsight Recall

Once logs are sanitized, `extract_error_signals` filters out `INFO` noise and keeps up to 12 lines matching `ERROR`, `CRITICAL`, `TimeoutError`, `exhausted`, `refused`, `oom`, or `5xx` statuses, then pairs them with the incident title and description:

```python
# backend/incident_analyzer.py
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
```

Trimming each matched line to 200 characters and capping at 12 lines keeps the query focused when we call `recall_incidents` using the [Hindsight docs](https://hindsight.vectorize.io/) SDK.

## Step 3: Force the LLM to Separate Facts From Hypotheses

When an on-call engineer reads an AI triage report, the worst UX is a confident paragraph that blends observed log lines with speculation. We enforced a strict Pydantic schema (`IncidentAnalysis`) on Groq's JSON-mode output (`openai/gpt-oss-120b` at `temperature=0.2`):

```python
# backend/incident_analyzer.py
class IncidentAnalysis(BaseModel):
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
```

And because transient network or rate-limit errors happen during real incidents, `analyze_with_groq` retries `APIConnectionError`, `APITimeoutError`, `RateLimitError`, and `InternalServerError` with linear backoff, while failing fast on `AuthenticationError`.

## Before and After: Raw Logs vs. Signal-Extracted Recall

Consider a `QueuePool` incident mixed with startup logs and an accidental `db_password=supersecret` line:

**Without sanitization and signal extraction:** The memory query gets diluted by startup noise, risks leaking `supersecret`, and the LLM returns an unstructured blob mixing guesses with facts.

**With `sanitize_logs` + `extract_error_signals` + Hindsight `recall()`:** Secrets are replaced with `[REDACTED]`, Hindsight receives only the `TimeoutError: QueuePool limit of size 20 overflow 10 reached` and `504 Gateway Timeout` signals, and returns matching `world` and `observation` records from past pool-exhaustion fixes. Groq then outputs `confirmed_facts` (observed directly in the log lines) separately from `hypotheses`, alongside `related_historical_incidents`.

## Lessons Learned

1. **Test your redaction regexes with prefixed keys:** `db_password`, `api_secret`, and `auth_token` behave differently from bare `password` under `\b` boundaries.
2. **Do not send raw log dumps to semantic search:** Extracting 10–12 error lines produces much cleaner Hindsight `recall()` matches than 400 lines of `INFO` logs.
3. **Schema-enforce the fact/hypothesis split:** Putting `confirmed_facts` and `hypotheses` in separate Pydantic fields makes it obvious to engineers what is proven vs. guessed.
4. **Never block triage if memory is temporarily unreachable:** In `backend/agent.py`, if Hindsight `recall()` times out, we set `memory_status="unavailable"` and still return the Groq log analysis.

You can inspect the full analyzer and test suite in our [GitHub repository](https://github.com/akshaymatlapelly/Incident-Response-Agent).
