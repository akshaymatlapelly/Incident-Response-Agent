import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import EmptyState from '../components/common/EmptyState'
import StatusBadge from '../components/common/StatusBadge'
import { SAMPLE_INCIDENTS } from '../data/sampleIncidents'
import { analyzeIncident } from '../services/api'
import { parseMemoryRecord } from '../utils/memoryParser'

const LIFECYCLE_STEPS = [
  'New incident received',
  'Error signals extracted',
  'Similar memories recalled',
  'Historical knowledge used in analysis',
  'Human-approved resolution submitted',
  'Verified experience retained in Hindsight',
  'Future incidents benefit from accumulated knowledge',
]

export default function Learning({ dashboardData }) {
  const { history, historyError } = dashboardData
  const [lessonSearch, setLessonSearch] = useState('')
  const [demoSampleId, setDemoSampleId] = useState(SAMPLE_INCIDENTS[0].id)
  const [demoResult, setDemoResult] = useState(null)
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoError, setDemoError] = useState(null)

  const records = useMemo(() => {
    return (history?.items || []).map((item, idx) => parseMemoryRecord(item, idx))
  }, [history])

  const patternCounts = useMemo(() => {
    const patterns = [
      { label: 'Database / Connection Pool', match: /database|pool|queuepool/i },
      { label: 'API Latency / 504 Timeout', match: /latency|504|timeout/i },
      { label: 'Service Restart / Recovery', match: /restart|normal/i },
      { label: 'Redis / Cache / Auth', match: /redis|auth|session|jwks/i },
    ]
    return patterns.map((p) => ({
      label: p.label,
      count: records.filter((r) => p.match.test(r.rawText)).length,
    }))
  }, [records])

  const lessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase()
    return records
      .filter((r) => r.hasResolution || r.lessons || r.outcome)
      .filter(
        (r) =>
          !q ||
          r.rawText.toLowerCase().includes(q) ||
          (r.lessons || '').toLowerCase().includes(q) ||
          (r.rootCause || '').toLowerCase().includes(q),
      )
  }, [records, lessonSearch])

  const handleRunComparison = async () => {
    if (demoLoading) return
    const sample = SAMPLE_INCIDENTS.find((s) => s.id === demoSampleId)
    if (!sample) return

    setDemoLoading(true)
    setDemoError(null)
    try {
      const res = await analyzeIncident({
        title: sample.title,
        description: sample.description,
        logs: sample.logs,
        recall_budget: 'mid',
      })
      setDemoResult(res)
    } catch (err) {
      setDemoError(err.message || 'Live comparison request failed.')
    } finally {
      setDemoLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              AI Learning &amp; Continuous Improvement Center
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Evidence-based patterns, verified lessons, and how Hindsight
              persistent memory informs future incident triage.
            </p>
          </div>
        </div>
      </section>

      {/* Recurring Patterns */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <TrendingUp className="h-4 w-4 text-[#2563EB]" />
            Recurring Incident Patterns (Derived from Hindsight Records)
          </div>
          <StatusBadge
            label={historyError ? 'Offline' : `${records.length} Records`}
            variant={historyError ? 'offline' : 'healthy'}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {patternCounts.map((pat) => (
            <div
              key={pat.label}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
            >
              <div className="text-xs text-[#64748B]">{pat.label}</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-[#111827]">
                {pat.count}
              </div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                Matching memory items
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Memory Lifecycle */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#111827]">
            Memory Learning Lifecycle
          </h3>
          <StatusBadge label="Architecture Workflow" variant="Investigating" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {LIFECYCLE_STEPS.map((label, idx) => (
            <div
              key={label}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
              <div className="font-mono text-[10px] font-semibold text-[#2563EB]">
                STEP {idx + 1}
              </div>
              <div className="mt-1.5 text-xs font-medium text-[#111827]">
                {label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Before and After Memory Demonstration */}
      <section className="rounded-xl border border-blue-200/80 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">
              Without Memory vs. With Hindsight Memory
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Run a live analysis to observe what Hindsight historical context
              is recalled and injected into Groq AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={demoSampleId}
              onChange={(e) => setDemoSampleId(e.target.value)}
              aria-label="Select sample incident for memory comparison"
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827]"
            >
              {SAMPLE_INCIDENTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRunComparison}
              disabled={demoLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {demoLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running Live Analysis...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Run Live Comparison
                </>
              )}
            </button>
          </div>
        </div>

        {demoError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#DC2626]">
            {demoError}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Without Memory (Stateless Baseline)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#334155]">
              A stateless LLM only sees the raw current logs and incident
              description. It has no awareness of prior production outages,
              previously verified fixes in your infrastructure, or team-specific
              postmortem lessons.
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                <BrainCircuit className="h-4 w-4" />
                With Hindsight Memory (Live Agent)
              </div>
              {demoResult && (
                <StatusBadge
                  label={`${demoResult.recalled_count} Recalled`}
                  variant="healthy"
                />
              )}
            </div>

            {demoResult ? (
              <div className="mt-2.5 space-y-2 text-xs text-[#111827]">
                <p>
                  <span className="font-semibold text-[#64748B]">
                    Root Cause:{' '}
                  </span>
                  {demoResult.analysis?.possible_root_cause}
                </p>
                {demoResult.analysis?.related_historical_incidents?.length >
                  0 && (
                  <div>
                    <span className="font-semibold text-[#2563EB]">
                      Linked Historical Context:
                    </span>
                    <ul className="mt-1 space-y-1 text-[#334155]">
                      {demoResult.analysis.related_historical_incidents.map(
                        (item, i) => (
                          <li key={i}>• {item}</li>
                        ),
                      )}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                Click <span className="font-semibold">Run Live Comparison</span>{' '}
                to execute{' '}
                <span className="font-mono">POST /api/incidents/analyze</span>{' '}
                and inspect real Hindsight memories recalled for the selected
                incident.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Lessons Learned Repository */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#D97706]" />
            <h3 className="text-sm font-semibold text-[#111827]">
              Verified Lessons &amp; Resolutions Repository
            </h3>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={lessonSearch}
              onChange={(e) => setLessonSearch(e.target.value)}
              placeholder="Search lessons or resolutions..."
              className="w-56 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {lessons.length === 0 ? (
          <EmptyState
            title="No matching lessons found"
            description="Verified lessons appear here after engineers approve resolutions in the Incident Analyzer."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {lessons.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.incidentId || item.shortId}
                  </span>
                  {item.when && (
                    <span className="font-mono text-[11px] text-[#64748B]">
                      {item.when}
                    </span>
                  )}
                </div>
                <p className="mt-2 font-semibold text-[#111827]">
                  {item.title}
                </p>
                {item.resolution && (
                  <p className="mt-1.5 text-[#334155]">
                    <span className="text-[#64748B]">Resolution: </span>
                    {item.resolution}
                  </p>
                )}
                {item.lessons && (
                  <p className="mt-1 text-[#0284C7]">
                    <span className="text-[#64748B]">Lesson: </span>
                    {item.lessons}
                  </p>
                )}
                {!item.resolution && !item.lessons && (
                  <p className="mt-1.5 text-[#334155]">{item.rawText}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
