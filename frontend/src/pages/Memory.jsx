import {
  ArrowRight,
  BrainCircuit,
  Calendar,
  Database,
  GitBranch,
  Layers,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import EmptyState from '../components/common/EmptyState'
import LoadingState from '../components/common/LoadingState'
import StatusBadge from '../components/common/StatusBadge'
import MetricCard from '../components/dashboard/MetricCard'
import { fetchIncidentHistory } from '../services/api'
import { computeMemoryStats, parseMemoryRecord } from '../utils/memoryParser'

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Memories' },
  { id: 'world', label: 'World Knowledge' },
  { id: 'experience', label: 'Experience' },
  { id: 'observation', label: 'Observations' },
]

export default function Memory({ dashboardData }) {
  const { health, history: initialHistory, historyError, loading: initialLoading } =
    dashboardData

  const [semanticQuery, setSemanticQuery] = useState(
    'production incident root cause resolution',
  )
  const [budget, setBudget] = useState('mid')
  const [keywordFilter, setKeywordFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [customHistory, setCustomHistory] = useState(null)
  const [querying, setQuerying] = useState(false)
  const [queryError, setQueryError] = useState(null)
  const [selectedMemory, setSelectedMemory] = useState(null)

  const activeHistory = customHistory || initialHistory
  const activeError = queryError || historyError

  const records = useMemo(() => {
    const items = activeHistory?.items || []
    return items.map((item, idx) => parseMemoryRecord(item, idx))
  }, [activeHistory])

  const stats = useMemo(() => computeMemoryStats(records), [records])

  const temporalCount = useMemo(
    () => records.filter((r) => Boolean(r.when)).length,
    [records],
  )
  const contextCount = useMemo(
    () => records.filter((r) => Boolean(r.where || r.context)).length,
    [records],
  )

  const filteredRecords = useMemo(() => {
    const kw = keywordFilter.trim().toLowerCase()
    return records.filter((rec) => {
      const matchesCat =
        categoryFilter === 'all' || rec.type === categoryFilter
      const matchesKw =
        !kw ||
        rec.rawText.toLowerCase().includes(kw) ||
        rec.id.toLowerCase().includes(kw) ||
        (rec.context || '').toLowerCase().includes(kw)
      return matchesCat && matchesKw
    })
  }, [records, categoryFilter, keywordFilter])

  const handleSemanticRecall = async (e) => {
    e.preventDefault()
    if (querying) return
    const q = semanticQuery.trim()
    if (!q) return

    setQuerying(true)
    setQueryError(null)
    try {
      const data = await fetchIncidentHistory(q, budget)
      setCustomHistory(data)
    } catch (err) {
      setQueryError(err.message || 'Failed to recall memories from Hindsight.')
    } finally {
      setQuerying(false)
    }
  }

  const isLoading = initialLoading || querying

  return (
    <div className="space-y-6">
      {/* Header + Semantic Recall Bar */}
      <section className="rounded-xl border border-blue-200/80 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#111827]">
                  Hindsight Memory Explorer
                </h2>
                <StatusBadge
                  label={
                    activeError
                      ? 'Retrieval Unavailable'
                      : health?.hindsight_configured
                        ? 'Bank Connected'
                        : 'Not Configured'
                  }
                  variant={
                    activeError
                      ? 'offline'
                      : health?.hindsight_configured
                        ? 'healthy'
                        : 'degraded'
                  }
                  dot
                />
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Explore persistent semantic memories, observations, and verified
                incident resolutions in bank{' '}
                <span className="font-mono font-medium text-[#2563EB]">
                  {health?.hindsight_bank_id || 'incident-response-agent'}
                </span>
                .
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#64748B]">
            Endpoint:{' '}
            <span className="font-mono font-medium text-[#111827]">
              {health?.hindsight_base_url || 'https://api.hindsight.ai'}
            </span>
          </div>
        </div>

        <form
          onSubmit={handleSemanticRecall}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={semanticQuery}
              onChange={(e) => setSemanticQuery(e.target.value)}
              placeholder="Run semantic recall query against Hindsight Cloud..."
              aria-label="Semantic recall query"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            aria-label="Recall budget"
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          >
            <option value="low">Budget: Low</option>
            <option value="mid">Budget: Mid</option>
            <option value="high">Budget: High</option>
          </select>

          <button
            type="submit"
            disabled={querying || !semanticQuery.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
          >
            {querying ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Recalling...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Recall Memories
              </>
            )}
          </button>
        </form>
      </section>

      {/* Memory Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Recalled Memories"
          value={activeError ? '—' : String(stats.total)}
          subtitle="Returned by Hindsight recall()"
          icon={Database}
          badgeLabel={activeError ? 'Offline' : 'Live API'}
          badgeVariant={activeError ? 'offline' : 'healthy'}
        />
        <MetricCard
          title="World Knowledge"
          value={activeError ? '—' : String(stats.byType.world)}
          subtitle="Fact-level incident records (type: world)"
          icon={Layers}
          accentClass="text-[#0284C7] bg-sky-50 border-sky-200/80"
        />
        <MetricCard
          title="Consolidated Observations"
          value={activeError ? '—' : String(stats.byType.observation)}
          subtitle="Synthesized patterns (type: observation)"
          icon={BrainCircuit}
          accentClass="text-[#2563EB] bg-blue-50 border-blue-200/80"
        />
        <MetricCard
          title="Resolution-Linked"
          value={activeError ? '—' : String(stats.withResolution)}
          subtitle="Memories containing verified fixes"
          icon={GitBranch}
          accentClass="text-[#16A34A] bg-green-50 border-green-200/80"
        />
      </section>

      {/* Memory Categories & Relationship Connections */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-7">
          <h3 className="text-sm font-semibold text-[#111827]">
            Memory Categories &amp; Relationship Dimensions
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Categories and metadata dimensions present in the current Hindsight
            recall payload.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">World Knowledge</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#111827]">
                {stats.byType.world}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                type = &quot;world&quot;
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">Experience</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#111827]">
                {stats.byType.experience}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                type = &quot;experience&quot;
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">Observations</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#111827]">
                {stats.byType.observation}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                type = &quot;observation&quot;
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">
                Temporal Metadata
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#2563EB]">
                {temporalCount}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                Records with &quot;When:&quot;
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">Entity / Context</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#0284C7]">
                {contextCount}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                Records with Where/Context
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[11px] text-[#64748B]">Causal Chains</div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#16A34A]">
                {stats.withResolution}
              </div>
              <div className="text-[10px] text-[#94A3B8]">
                Cause → Fix links
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-5">
          <h3 className="text-sm font-semibold text-[#111827]">
            Incident → Root Cause → Resolution Flow
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Click any connected memory to inspect its full operational context.
          </p>

          <div className="mt-4 space-y-2.5">
            {records.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                onClick={() => setSelectedMemory(rec)}
                className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div className="flex items-center gap-2 text-[11px]">
                  <StatusBadge label={rec.type} variant="Medium" />
                  <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
                  <span className="truncate font-semibold text-[#111827]">
                    {rec.title}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#64748B]">
                  <span className="font-mono font-medium text-[#2563EB]">
                    {rec.shortId}
                  </span>
                  {rec.when && <span>When: {rec.when}</span>}
                  {rec.where && <span>Where: {rec.where}</span>}
                </div>
              </div>
            ))}
            {records.length === 0 && !isLoading && (
              <p className="text-xs text-[#64748B]">
                No records available to visualize.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Memory Explorer */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">
              Historical Memory Browser
            </h3>
            <p className="text-xs text-[#64748B]">
              Select any memory card to view full metadata, root cause, and
              resolution details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                placeholder="Filter by keyword..."
                aria-label="Filter memory records by keyword"
                className="w-48 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    categoryFilter === cat.id
                      ? 'border border-blue-200 bg-blue-50 text-[#2563EB]'
                      : 'border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#111827]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <LoadingState
            rows={4}
            label="Recalling memories from Hindsight Cloud..."
          />
        ) : activeError ? (
          <EmptyState
            title="Hindsight Memory Unavailable"
            description={activeError}
          />
        ) : filteredRecords.length === 0 ? (
          <EmptyState
            title="No matching memories"
            description="Adjust your keyword or category filter, or run a broader semantic recall query above."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredRecords.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => setSelectedMemory(rec)}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-left transition-all hover:border-blue-300 hover:bg-white hover:shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-[#2563EB]">
                      {rec.shortId}
                    </span>
                    <StatusBadge label={rec.type} variant="Medium" />
                  </div>
                  <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[#334155]">
                    {rec.rawText}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-2.5 text-[11px] text-[#64748B]">
                  {rec.when && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {rec.when}
                    </span>
                  )}
                  {rec.where && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {rec.where}
                    </span>
                  )}
                  {!rec.when && !rec.where && rec.context && (
                    <span className="truncate font-mono">{rec.context}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Memory Details Drawer */}
      {selectedMemory && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs"
          onClick={() => setSelectedMemory(null)}
        >
          <div
            className="h-full w-full max-w-lg overflow-y-auto border-l border-[#E2E8F0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-[#2563EB]">
                    {selectedMemory.id}
                  </span>
                  <StatusBadge label={selectedMemory.type} variant="Medium" />
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#111827]">
                  Memory Record Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemory(null)}
                className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-slate-50 hover:text-[#111827]"
                aria-label="Close memory detail drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Raw Hindsight Memory
                </div>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#111827]">
                  {selectedMemory.rawText}
                </p>
              </div>

              {(selectedMemory.when ||
                selectedMemory.where ||
                selectedMemory.context) && (
                <div className="grid grid-cols-2 gap-3">
                  {selectedMemory.when && (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="text-[#64748B]">Timestamp (When)</div>
                      <div className="mt-1 font-mono text-[#111827]">
                        {selectedMemory.when}
                      </div>
                    </div>
                  )}
                  {selectedMemory.where && (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="text-[#64748B]">Location (Where)</div>
                      <div className="mt-1 text-[#111827]">
                        {selectedMemory.where}
                      </div>
                    </div>
                  )}
                  {selectedMemory.context && (
                    <div className="col-span-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="text-[#64748B]">Context Tag</div>
                      <div className="mt-1 font-mono text-[#111827]">
                        {selectedMemory.context}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selectedMemory.rootCause && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div className="font-semibold text-[#D97706]">Root Cause</div>
                  <p className="mt-1 text-[#334155]">
                    {selectedMemory.rootCause}
                  </p>
                </div>
              )}

              {selectedMemory.resolution && (
                <div className="rounded-lg border border-green-200 bg-green-50/70 p-3">
                  <div className="font-semibold text-[#16A34A]">
                    Verified Resolution
                  </div>
                  <p className="mt-1 text-[#334155]">
                    {selectedMemory.resolution}
                  </p>
                </div>
              )}

              {selectedMemory.outcome && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="font-semibold text-[#334155]">Outcome</div>
                  <p className="mt-1 text-[#475569]">
                    {selectedMemory.outcome}
                  </p>
                </div>
              )}

              {selectedMemory.lessons && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                  <div className="font-semibold text-[#2563EB]">
                    Lessons Learned
                  </div>
                  <p className="mt-1 text-[#334155]">
                    {selectedMemory.lessons}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
