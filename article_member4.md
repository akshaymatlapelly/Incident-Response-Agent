# Designing an Incident Investigation UI Around Hindsight Memory

Most AI developer tools default to a chat box. For production incident response, a chat box is the wrong interface: when an API is returning 504s, an engineer does not want to scroll through conversational bubbles to figure out what is a confirmed log line, what is an AI guess, and what actually worked the last time this service broke.

I built the React frontend—including the Incident Analyzer, Investigation Timeline, and Memory Explorer—on top of our FastAPI and [Hindsight](https://github.com/vectorize-io/hindsight) backend. Here is how we structured the UI so [agent memory](https://vectorize.io/what-is-agent-memory) feels like an engineering observability tool rather than a chatbot.

## Making Hindsight Recall First-Class in the Analyzer

On the `/analyzer` page, we used a two-column layout for active triage (incident input + log editor on the left, structured analysis on the right) and placed two dedicated panels directly below:
1. **Hindsight Persistent Memory Recall (`HistoricalMemoryPanel.jsx`)**
2. **Human-in-the-Loop Resolution Approval (`ResolutionApproval.jsx`)**

Every recalled item from Hindsight arrives as `{ id, text, type, context }`. Instead of dumping raw strings, `frontend/src/utils/memoryParser.js` parses structured fields (`Incident:`, `Root cause:`, `Resolution:`, `Outcome:`, `Lessons learned:`, `When:`, `Where:`) when present, and falls back cleanly to raw text when Hindsight returns a synthesized `observation`:

```javascript
// frontend/src/utils/memoryParser.js
export function parseMemoryRecord(item, index = 0) {
  const rawText = (item?.text || '').trim()
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean)

  const fields = {}
  for (const line of lines) {
    const colonIdx = line.indexOf(':')
    if (colonIdx > 0 && colonIdx < 32) {
      const key = line.slice(0, colonIdx).trim().toLowerCase()
      const value = line.slice(colonIdx + 1).trim()
      if (value) fields[key] = value
    }
  }

  let whenValue = null
  const whenMatch = rawText.match(/\|\s*When:\s*([^|]+)/i)
  if (whenMatch) whenValue = whenMatch[1].trim()

  return {
    id: String(item?.id || `mem-${index + 1}`),
    rawText,
    type: item?.type || 'unknown',
    when: whenValue,
    rootCause: fields['verified root cause'] || fields['root cause'] || null,
    resolution: fields.resolution || null,
    outcome: fields.outcome || null,
    lessons: fields['lessons learned'] || null,
  }
}
```

We also made sure not to fabricate metrics: `computeMemoryStats` computes `world`, `experience`, `observation`, and resolution counts strictly from the records returned by `GET /api/incidents/history`, and any demonstration charts on the Overview dashboard are explicitly badged `Demo Data`.

## A 7-Stage Timeline That Never Fakes Progress

On `/investigation`, engineers need to see exactly where an incident stands—from detection through human approval and memory retention. Rather than hardcoding green checkmarks, `buildInvestigationStages` in `frontend/src/pages/Investigation.jsx` derives every stage's status strictly from the backend response:

```javascript
// frontend/src/pages/Investigation.jsx
const memoryCompleted =
  result?.memory_status === 'ok' && (result?.recalled_count ?? 0) > 0
const memoryWarning = Boolean(result) && !memoryCompleted

// Stage 6 & 7 only turn green after POST /api/incidents/resolve succeeds
{
  step: 6,
  label: 'Human approval',
  status: resolved ? 'completed' : result ? 'active' : 'pending',
},
{
  step: 7,
  label: 'Resolution recorded',
  status: resolved ? 'completed' : 'pending',
}
```

If Hindsight recall returned zero matches or was unreachable, Stage 3 renders an amber warning icon instead of pretending memory succeeded. And Stages 6 and 7 stay pending until the engineer checks the verification box and submits `POST /api/incidents/resolve`.

## Exploring Hindsight Memory Directly

In `Memory.jsx` (`/memory`), engineers can run live semantic recall queries with `low`, `mid`, or `high` recall budgets against `GET /api/incidents/history`, filter by Hindsight memory type (`world`, `experience`, `observation`), and click any card to open a slide-over detail drawer showing the raw memory text, `When`/`Where` metadata, root cause, and verified resolution.

One limitation we caught early in development: cross-origin requests from Vite (`127.0.0.1:5173`) to FastAPI (`127.0.0.1:8000`) would fail CORS unless configured. Using Vite's `server.proxy` for `/api` in `frontend/vite.config.js` kept all browser requests same-origin in development while `apiClient` in `frontend/src/services/api.js` automatically attaches the user's `Bearer` JWT on every request. See the [Hindsight docs](https://hindsight.vectorize.io/) for the underlying recall parameters we surface in the UI.

## Before and After: Chatbot vs. Structured Workspace

**Before:** A single text stream where confirmed log lines, speculative root causes, and historical references are buried in markdown paragraphs, and nothing enforces human sign-off.

**After:** Engineers see **Confirmed Facts** (green) side-by-side with **AI Hypotheses** (amber), a dedicated **Hindsight Persistent Memory Recall** panel highlighting past verified fixes, a chronological **Error Log Viewer**, and an explicit **Approve & Save to Hindsight Memory** gate.

## Lessons Learned

1. **Never fake green status indicators:** Tie every badge and timeline stage to real API responses (`health.status`, `memory_status`, `resolutionResult.retained`).
2. **Parse defensively:** Hindsight returns both structured incident notes (`world`) and natural-language summaries (`observation`), so the UI should handle both gracefully.
3. **Separate read-only exploration from write actions:** Letting engineers browse `/memory` and `/history` freely while gating `/api/incidents/resolve` behind an explicit confirmation checkbox builds trust.

Explore the full React + Vite frontend and backend integration in our [GitHub repository](https://github.com/akshaymatlapelly/Incident-Response-Agent).
