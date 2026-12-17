import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Cpu,
  FileTerminal,
  SearchCode,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import HistoricalMemoryPanel from '../components/analyzer/HistoricalMemoryPanel'
import ResolutionApproval from '../components/analyzer/ResolutionApproval'
import EmptyState from '../components/common/EmptyState'
import StatusBadge from '../components/common/StatusBadge'

function parseLogTimeline(logs = '') {
  return logs
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const tsMatch = line.match(
        /^(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)\s+(.*)$/,
      )
      const timestamp = tsMatch ? tsMatch[1] : `Line ${index + 1}`
      const body = tsMatch ? tsMatch[2] : line

      const upper = body.toUpperCase()
      let level = 'INFO'
      if (upper.includes('CRITICAL') || upper.includes('FATAL')) {
        level = 'CRITICAL'
      } else if (
        upper.includes('ERROR') ||
        upper.includes('EXCEPTION') ||
        upper.includes('504')
      ) {
        level = 'ERROR'
      } else if (upper.includes('WARN')) {
        level = 'WARN'
      }

      return { id: index, timestamp, body, level }
    })
}

function buildInvestigationStages(activeInvestigation) {
  const result = activeInvestigation?.result
  const analysis = result?.analysis
  const resolved = Boolean(activeInvestigation?.resolutionResult?.retained)

  const memoryCompleted =
    result?.memory_status === 'ok' && (result?.recalled_count ?? 0) > 0
  const memoryWarning = Boolean(result) && !memoryCompleted

  return [
    {
      step: 1,
      label: 'Incident detected',
      status: activeInvestigation?.input ? 'completed' : 'pending',
      detail: activeInvestigation?.input?.submittedAt
        ? `Submitted ${new Date(activeInvestigation.input.submittedAt).toLocaleTimeString()}`
        : 'Waiting for incident submission',
    },
    {
      step: 2,
      label: 'Logs analyzed',
      status: analysis ? 'completed' : 'pending',
      detail: analysis
        ? `${analysis.supporting_evidence?.length || 0} evidence signal(s) extracted`
        : 'Pending Groq analysis',
    },
    {
      step: 3,
      label: 'Historical memories recalled',
      status: memoryCompleted
        ? 'completed'
        : memoryWarning
          ? 'warning'
          : 'pending',
      detail: result
        ? result.memory_status === 'ok'
          ? `${result.recalled_count} memory item(s) retrieved from Hindsight`
          : 'Hindsight memory unavailable'
        : 'Pending memory query',
    },
    {
      step: 4,
      label: 'Root cause investigated',
      status: analysis?.possible_root_cause ? 'completed' : 'pending',
      detail: analysis
        ? `${analysis.confirmed_facts?.length || 0} confirmed, ${analysis.hypotheses?.length || 0} hypotheses`
        : 'Pending root cause assessment',
    },
    {
      step: 5,
      label: 'Resolution proposed',
      status: analysis?.suggested_resolution ? 'completed' : 'pending',
      detail: analysis?.suggested_resolution
        ? 'AI remediation proposal ready for review'
        : 'Pending proposal',
    },
    {
      step: 6,
      label: 'Human approval',
      status: resolved ? 'completed' : result ? 'active' : 'pending',
      detail: resolved
        ? 'Verified by engineer'
        : result
          ? 'Awaiting explicit engineer confirmation'
          : 'Pending analysis',
    },
    {
      step: 7,
      label: 'Resolution recorded',
      status: resolved ? 'completed' : 'pending',
      detail: resolved
        ? `Retained in ${activeInvestigation.resolutionResult.bank_id || 'Hindsight'}`
        : 'Not yet persisted to Hindsight',
    },
  ]
}

export default function Investigation({
  activeInvestigation,
  onResolutionComplete,
  onRefreshDashboard,
}) {
  if (!activeInvestigation?.result) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
              <SearchCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                Investigation Workspace
              </h2>
              <p className="text-xs text-[#64748B]">
                Structured vertical timeline, log forensics, and human-approved remediation
              </p>
            </div>
          </div>
        </div>

        <EmptyState
          title="No active incident investigation"
          description="Analyze an incident in the Incident Analyzer first to populate the investigation timeline, log viewer, and Hindsight memory connections."
          action={
            <Link
              to="/analyzer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Cpu className="h-4 w-4" />
              Go to Incident Analyzer
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      </div>
    )
  }

  const { input, result, resolutionResult } = activeInvestigation
  const { analysis, incident_id } = result
  const stages = buildInvestigationStages(activeInvestigation)
  const logTimeline = parseLogTimeline(input?.logs || '')
  const isResolved = Boolean(resolutionResult?.retained)

  return (
    <div className="space-y-6">
      {/* Incident Summary */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]">
                {incident_id}
              </span>
              <StatusBadge label={analysis.severity} dot />
              <StatusBadge
                label={
                  isResolved ? 'Resolution Recorded' : 'Awaiting Human Approval'
                }
                variant={isResolved ? 'Resolved' : 'Investigating'}
                dot
              />
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] text-[#475569]">
                {analysis.error_category}
              </span>
            </div>

            <h2 className="mt-3 text-xl font-semibold text-[#111827]">
              {analysis.incident_title}
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">{input?.description}</p>
          </div>

          <Link
            to="/analyzer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-slate-50"
          >
            Analyze Another Incident
          </Link>
        </div>
      </section>

      {/* Vertical Investigation Timeline + Log Viewer & Root Cause */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Clean Vertical Timeline */}
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-4">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#334155]">
            <Clock className="h-4 w-4 text-[#2563EB]" />
            Investigation Timeline
          </div>

          <ol className="relative ml-2.5 space-y-5 border-l border-[#E2E8F0] pl-5">
            {stages.map((stage) => {
              const isDone = stage.status === 'completed'
              const isWarn = stage.status === 'warning'
              const isActive = stage.status === 'active'

              return (
                <li key={stage.step} className="relative">
                  <span className="absolute -left-[29px] top-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    ) : isWarn ? (
                      <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                    ) : isActive ? (
                      <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300" />
                    )}
                  </span>
                  <div className="text-xs font-semibold text-[#111827]">
                    {stage.step}. {stage.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#64748B]">
                    {stage.detail}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Right: Error Log Viewer + Root Cause Analysis */}
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#334155]">
                <FileTerminal className="h-4 w-4 text-[#2563EB]" />
                Error Log Viewer
              </div>
              <span className="font-mono text-[11px] text-[#64748B]">
                {logTimeline.length} line(s)
              </span>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {logTimeline.map((entry) => {
                const levelStyle =
                  entry.level === 'CRITICAL' || entry.level === 'ERROR'
                    ? 'border-red-200 bg-red-50/70 text-[#DC2626]'
                    : entry.level === 'WARN'
                      ? 'border-amber-200 bg-amber-50/70 text-[#D97706]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'

                return (
                  <div
                    key={entry.id}
                    className={`rounded-lg border p-2.5 font-mono text-[11px] ${levelStyle}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] opacity-75">
                      <span>{entry.timestamp}</span>
                      <span className="font-semibold">{entry.level}</span>
                    </div>
                    <div className="mt-1 break-words leading-relaxed">
                      {entry.body}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
              Root Cause Analysis &amp; Suggested Remediation
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706]">
                Probable Root Cause
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#111827]">
                {analysis.possible_root_cause}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-green-200 bg-green-50/50 p-3">
                <div className="text-[11px] font-semibold text-[#16A34A]">
                  Confirmed Facts ({analysis.confirmed_facts?.length || 0})
                </div>
                <ul className="mt-2 space-y-1 text-xs text-[#334155]">
                  {(analysis.confirmed_facts || []).map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="text-[11px] font-semibold text-[#D97706]">
                  AI Hypotheses ({analysis.hypotheses?.length || 0})
                </div>
                <ul className="mt-2 space-y-1 text-xs text-[#334155]">
                  {(analysis.hypotheses || []).map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Suggested Remediation Steps
              </div>
              <ol className="mt-2 space-y-1.5 text-xs text-[#334155]">
                {(analysis.recommended_troubleshooting_steps || []).map(
                  (step, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                    >
                      {idx + 1}. {step}
                    </li>
                  ),
                )}
              </ol>
            </div>
          </section>
        </div>
      </div>

      {/* Historical Memory Connections */}
      <HistoricalMemoryPanel
        memoryStatus={result.memory_status}
        recalledCount={result.recalled_count}
        recalledMemories={result.recalled_memories}
        memoryWarning={result.memory_warning}
        relatedHistoricalIncidents={analysis.related_historical_incidents || []}
        lessonsLearned={analysis.lessons_learned || []}
      />

      {/* Resolution Approval */}
      <ResolutionApproval
        key={result.incident_id}
        result={result}
        resolutionResult={resolutionResult}
        onResolved={(res, meta) => {
          onResolutionComplete?.(res, meta)
          onRefreshDashboard?.()
        }}
      />
    </div>
  )
}
