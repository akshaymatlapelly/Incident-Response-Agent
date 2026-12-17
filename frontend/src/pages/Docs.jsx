import { BookOpen, Check, Copy } from 'lucide-react'
import { useState } from 'react'
import StatusBadge from '../components/common/StatusBadge'
import { useToast } from '../components/common/ToastProvider'

const ENDPOINTS = [
  {
    id: 'health',
    method: 'GET',
    path: '/api/incidents/health',
    title: 'System Health',
    summary:
      'Check application health, Groq configuration, and Hindsight Cloud memory bank status without exposing secrets.',
    requestExample: 'curl -X GET http://127.0.0.1:8000/api/incidents/health',
    responseExample: `{
  "status": "healthy",
  "groq_configured": true,
  "groq_model": "openai/gpt-oss-120b",
  "hindsight_configured": true,
  "hindsight_base_url": "https://api.hindsight.ai",
  "hindsight_bank_id": "incident-response-agent"
}`,
    errors: ['500: Internal server error if health check fails unexpectedly'],
  },
  {
    id: 'analyze',
    method: 'POST',
    path: '/api/incidents/analyze',
    title: 'Analyze Incident',
    summary:
      'Sanitize logs, recall similar historical incidents from Hindsight Cloud, and run Groq AI root-cause analysis. Does not auto-save unverified guesses.',
    requestExample: `{
  "title": "Production API High Latency and 504 Timeouts",
  "description": "Checkout endpoints are timing out with HTTP 504.",
  "logs": "2026-12-16T10:01:02Z ERROR db.pool: QueuePool limit reached",
  "recall_budget": "mid"
}`,
    responseExample: `{
  "incident_id": "inc-febae3b3",
  "analysis": {
    "incident_title": "Production API High Latency and 504 Timeouts",
    "severity": "Critical",
    "error_category": "Database Connection Pool Exhaustion",
    "possible_root_cause": "Confirmed: QueuePool limit reached...",
    "confirmed_facts": ["QueuePool limit reached"],
    "hypotheses": ["Traffic spike or slow queries"],
    "supporting_evidence": ["ERROR db.pool: QueuePool limit reached"],
    "recommended_troubleshooting_steps": ["Inspect active DB connections"],
    "suggested_resolution": "Increase pool size after engineer approval",
    "confidence_level": "High",
    "related_historical_incidents": ["..."],
    "lessons_learned": ["Alert at 80% pool utilization"]
  },
  "memory_status": "ok",
  "recalled_count": 9,
  "recalled_memories": [{"id": "...", "text": "...", "type": "world", "context": "..."}],
  "memory_warning": null,
  "requires_human_approval": true,
  "retained_to_memory": false
}`,
    errors: [
      '422: Empty or whitespace-only title, description, or logs',
      '500: Missing GROQ_API_KEY configuration',
      '502: Upstream Groq AI request failed',
    ],
  },
  {
    id: 'resolve',
    method: 'POST',
    path: '/api/incidents/resolve',
    title: 'Record Verified Resolution',
    summary:
      'Persist an engineer-verified incident resolution, outcome, and lessons learned into Hindsight Cloud memory.',
    requestExample: `{
  "incident_id": "inc-febae3b3",
  "incident_title": "Production API High Latency and 504 Timeouts",
  "root_cause": "Database QueuePool exhausted under peak load",
  "actual_resolution": "Increased QueuePool size to 50 and restarted pods",
  "outcome": "HTTP 504 errors stopped and latency returned to normal",
  "lessons_learned": ["Alert when pool utilization exceeds 80%"]
}`,
    responseExample: `{
  "incident_id": "inc-febae3b3",
  "retained": true,
  "bank_id": "incident-response-agent",
  "items_count": 1,
  "message": "Verified incident resolution saved to Hindsight memory."
}`,
    errors: [
      '422: Empty incident_id, actual_resolution, or outcome',
      '500: Missing Hindsight configuration',
      '502: Hindsight Cloud retain() failure',
    ],
  },
  {
    id: 'history',
    method: 'GET',
    path: '/api/incidents/history',
    title: 'Query Incident History',
    summary:
      'Query Hindsight Cloud for historical incident memories matching a semantic search query.',
    requestExample:
      'curl -X GET "http://127.0.0.1:8000/api/incidents/history?query=database+connection+pool&budget=mid"',
    responseExample: `{
  "query": "database connection pool",
  "count": 9,
  "items": [
    {
      "id": "c479e5e7-e46c-4aec-8740-1f947c813680",
      "text": "Increased database connection pool and restarted the service...",
      "type": "world",
      "context": "incident-response-connection-test"
    }
  ]
}`,
    errors: [
      '422: Invalid query or budget parameter',
      '500: Missing Hindsight configuration',
      '502: Hindsight Cloud recall() failure',
    ],
  },
]

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const { notify } = useToast()

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      notify({
        type: 'success',
        title: 'Copied to Clipboard',
        message: 'Code snippet copied.',
      })
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#475569] hover:bg-slate-50"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-[#16A34A]" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          Copy
        </>
      )}
    </button>
  )
}

export default function Docs() {
  const [activeId, setActiveId] = useState('health')

  const scrollToEndpoint = (id) => {
    setActiveId(id)
    const el = document.getElementById(`ep-${id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              API Documentation
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Reference for the FastAPI backend endpoints powering the Incident
              Response Agent. Credentials are managed server-side in{' '}
              <span className="font-mono text-[#111827]">.env</span>.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar Endpoint Navigation */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
            <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              Endpoints
            </div>
            <nav className="space-y-1" aria-label="API Endpoints">
              {ENDPOINTS.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => scrollToEndpoint(ep.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    activeId === ep.id
                      ? 'bg-blue-50 font-semibold text-[#2563EB]'
                      : 'text-[#64748B] hover:bg-slate-50 hover:text-[#111827]'
                  }`}
                >
                  <span className="truncate">{ep.title}</span>
                  <span className="font-mono text-[10px]">{ep.method}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        {/* Endpoint Cards */}
        <div className="space-y-4 lg:col-span-9">
          {ENDPOINTS.map((ep) => (
            <section
              key={ep.path}
              id={`ep-${ep.id}`}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge
                  label={ep.method}
                  variant={ep.method === 'GET' ? 'healthy' : 'Investigating'}
                />
                <code className="font-mono text-sm font-semibold text-[#111827]">
                  {ep.path}
                </code>
              </div>
              <p className="mt-2 text-xs text-[#64748B]">{ep.summary}</p>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <span>Request Example</span>
                    <CopyButton text={ep.requestExample} />
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#111827]">
                    {ep.requestExample}
                  </pre>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <span>Response Example</span>
                    <CopyButton text={ep.responseExample} />
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] text-[#16A34A]">
                    {ep.responseExample}
                  </pre>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#64748B]">
                <span className="font-semibold text-[#334155]">
                  Error codes:
                </span>
                {ep.errors.map((err) => (
                  <span
                    key={err}
                    className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[#475569]"
                  >
                    {err}
                  </span>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
