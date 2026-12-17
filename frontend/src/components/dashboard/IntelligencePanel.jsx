import { BrainCircuit, Cpu, Database, RefreshCw } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

export default function IntelligencePanel({
  health,
  history,
  healthError,
  historyError,
  lastSyncedAt,
  loading,
}) {
  const hindsightOk = Boolean(health?.hindsight_configured) && !historyError
  const groqOk = Boolean(health?.groq_configured) && !healthError
  const storedMemories =
    typeof history?.count === 'number' ? history.count : '—'

  return (
    <div className="rounded-xl border border-blue-200/80 bg-white p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">
              AI Intelligence Overview
            </h3>
            <p className="text-xs text-[#64748B]">
              Live status from FastAPI health &amp; Hindsight memory endpoints
            </p>
          </div>
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
            Syncing...
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Hindsight Memory</span>
            <Database className="h-3.5 w-3.5 text-[#2563EB]" />
          </div>
          <div className="mt-2">
            <StatusBadge
              label={
                healthError || historyError
                  ? 'Unavailable'
                  : hindsightOk
                    ? 'Connected'
                    : 'Not Configured'
              }
              variant={
                healthError || historyError
                  ? 'offline'
                  : hindsightOk
                    ? 'healthy'
                    : 'degraded'
              }
              dot
            />
          </div>
          <div className="mt-2 truncate font-mono text-[11px] text-[#64748B]">
            {health?.hindsight_bank_id || 'incident-response-agent'}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Groq AI Engine</span>
            <Cpu className="h-3.5 w-3.5 text-[#0284C7]" />
          </div>
          <div className="mt-2">
            <StatusBadge
              label={
                healthError
                  ? 'Unavailable'
                  : groqOk
                    ? 'Configured'
                    : 'Not Configured'
              }
              variant={
                healthError ? 'offline' : groqOk ? 'healthy' : 'degraded'
              }
              dot
            />
          </div>
          <div className="mt-2 truncate font-mono text-[11px] text-[#64748B]">
            {health?.groq_model || 'openai/gpt-oss-120b'}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">Total Stored Memories</div>
          <div className="mt-2 font-mono text-xl font-semibold text-[#111827]">
            {storedMemories}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Recalled by query
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">
            Recent Memory Retrieval
          </div>
          <div className="mt-2 text-xs font-semibold text-[#111827]">
            {lastSyncedAt
              ? lastSyncedAt.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })
              : 'Pending'}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {historyError ? 'Retrieval failed' : 'Synced via /history'}
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="text-[11px] text-[#64748B]">
            Recently Recalled Items
          </div>
          <div className="mt-2 text-xs font-semibold text-[#111827]">
            {history?.items?.length ? `${history.items.length} active` : 'None'}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Hindsight semantic bank
          </div>
        </div>
      </div>
    </div>
  )
}
