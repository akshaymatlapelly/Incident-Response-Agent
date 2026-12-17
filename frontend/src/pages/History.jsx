import {
  AlertOctagon,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  History as HistoryIcon,
  Search,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import EmptyState from '../components/common/EmptyState'
import LoadingState from '../components/common/LoadingState'
import StatusBadge from '../components/common/StatusBadge'
import MetricCard from '../components/dashboard/MetricCard'
import { fetchIncidentHistory } from '../services/api'
import { computeMemoryStats, parseMemoryRecord } from '../utils/memoryParser'

const PAGE_SIZE = 8

export default function History({ dashboardData }) {
  const { history: initialHistory, historyError, loading: initialLoading } =
    dashboardData
  const [searchParams] = useSearchParams()
  const initialQueryParam = searchParams.get('q') || ''
  const initialIdParam = searchParams.get('id') || ''

  const [searchText, setSearchText] = useState(initialQueryParam)
  const [severityFilter, setSeverityFilter] = useState('All')
  const [resolutionFilter, setResolutionFilter] = useState('All')
  const [sortAsc, setSortAsc] = useState(false)
  const [page, setPage] = useState(1)
  const [customHistory, setCustomHistory] = useState(null)
  const [searchingBackend, setSearchingBackend] = useState(false)
  const [backendError, setBackendError] = useState(null)
  const [selectedRecordId, setSelectedRecordId] = useState(initialIdParam || null)

  const activeHistory = customHistory || initialHistory
  const activeError = backendError || historyError

  const records = useMemo(() => {
    const items = activeHistory?.items || []
    return items.map((item, idx) => parseMemoryRecord(item, idx))
  }, [activeHistory])

  const stats = useMemo(() => computeMemoryStats(records), [records])

  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    const list = records.filter((rec) => {
      const matchesQ =
        !q ||
        rec.title.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        rec.rawText.toLowerCase().includes(q)
      const matchesSev =
        severityFilter === 'All' || rec.derivedSeverity === severityFilter
      const matchesRes =
        resolutionFilter === 'All' ||
        (resolutionFilter === 'Resolved' ? rec.hasResolution : !rec.hasResolution)
      return matchesQ && matchesSev && matchesRes
    })

    return sortAsc
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list
  }, [records, searchText, severityFilter, resolutionFilter, sortAsc])

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRecords = filteredRecords.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  )

  const selectedRecord = useMemo(() => {
    if (!selectedRecordId) return null
    return (
      records.find(
        (r) => r.id === selectedRecordId || r.shortId === selectedRecordId,
      ) || null
    )
  }, [records, selectedRecordId])

  const handleBackendSearch = async (e) => {
    e.preventDefault()
    const q = searchText.trim()
    if (!q || searchingBackend) return
    setSearchingBackend(true)
    setBackendError(null)
    try {
      const data = await fetchIncidentHistory(q, 'mid')
      setCustomHistory(data)
      setPage(1)
    } catch (err) {
      setBackendError(err.message || 'Failed to query incident history.')
    } finally {
      setSearchingBackend(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
              <HistoryIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[#111827]">
                  Incident History
                </h2>
                <StatusBadge
                  label={activeError ? 'Offline' : 'Live Hindsight'}
                  variant={activeError ? 'offline' : 'healthy'}
                  dot
                />
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Historical incident records retrieved from{' '}
                <span className="font-mono text-[#111827]">
                  GET /api/incidents/history
                </span>
                .
              </p>
            </div>
          </div>

          <form onSubmit={handleBackendSearch} className="flex gap-2">
            <input
              type="search"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value)
                setPage(1)
              }}
              placeholder="Search Hindsight history..."
              aria-label="Search Hindsight incident history"
              className="w-56 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchingBackend || !searchText.trim()}
              className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {searchingBackend ? 'Searching...' : 'Query Hindsight'}
            </button>
          </form>
        </div>
      </section>

      {/* Real Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Returned Records"
          value={activeError ? '—' : String(stats.total)}
          subtitle="Count from GET /api/incidents/history"
          icon={HistoryIcon}
          badgeLabel={activeError ? 'Offline' : 'Live API'}
          badgeVariant={activeError ? 'offline' : 'healthy'}
        />
        <MetricCard
          title="Critical-Tagged"
          value={activeError ? '—' : String(stats.criticalCount)}
          subtitle="Derived from critical/outage/504 signals"
          icon={AlertOctagon}
          accentClass="text-[#DC2626] bg-red-50 border-red-200/80"
        />
        <MetricCard
          title="High-Severity"
          value={activeError ? '—' : String(stats.highCount)}
          subtitle="Derived from latency/timeout/pool signals"
          icon={Flame}
          accentClass="text-[#D97706] bg-amber-50 border-amber-200/80"
        />
        <MetricCard
          title="With Resolution Info"
          value={activeError ? '—' : String(stats.withResolution)}
          subtitle="Records mentioning verified fixes"
          icon={CheckCircle2}
          accentClass="text-[#16A34A] bg-green-50 border-green-200/80"
        />
      </section>

      {/* Filter & Table */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value)
                  setPage(1)
                }}
                placeholder="Filter by title or ID..."
                className="w-48 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by severity"
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#111827]"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              value={resolutionFilter}
              onChange={(e) => {
                setResolutionFilter(e.target.value)
                setPage(1)
              }}
              aria-label="Filter by resolution status"
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#111827]"
            >
              <option value="All">All Statuses</option>
              <option value="Resolved">Has Resolution</option>
              <option value="Unresolved">Observation / Context</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Sort Title
          </button>
        </div>

        {initialLoading || searchingBackend ? (
          <LoadingState
            rows={5}
            label="Loading incident history from Hindsight..."
          />
        ) : activeError ? (
          <EmptyState
            title="Unable to load incident history"
            description={activeError}
          />
        ) : paginatedRecords.length === 0 ? (
          <EmptyState
            title="No historical records match your filters"
            description="Clear filters or submit a new Hindsight search query."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                    <th className="py-2.5 pr-4 font-semibold">Incident ID</th>
                    <th className="py-2.5 pr-4 font-semibold">Incident Title</th>
                    <th className="py-2.5 pr-4 font-semibold">Severity</th>
                    <th className="py-2.5 pr-4 font-semibold">Root Cause</th>
                    <th className="py-2.5 pr-4 font-semibold">Resolution</th>
                    <th className="py-2.5 pr-4 font-semibold">Date</th>
                    <th className="py-2.5 text-right font-semibold">Memory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paginatedRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      onClick={() => setSelectedRecordId(rec.id)}
                      className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="py-3 pr-4 font-mono font-medium text-[#2563EB]">
                        {rec.incidentId || rec.shortId}
                      </td>
                      <td className="max-w-xs truncate py-3 pr-4 font-medium text-[#111827]">
                        {rec.title}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge label={rec.derivedSeverity} />
                      </td>
                      <td className="max-w-[180px] truncate py-3 pr-4 text-[#64748B]">
                        {rec.rootCause || 'See memory text'}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge
                          label={rec.hasResolution ? 'Resolved' : 'Observation'}
                          variant={rec.hasResolution ? 'Resolved' : 'Medium'}
                          dot
                        />
                      </td>
                      <td className="py-3 pr-4 font-mono text-[#64748B]">
                        {rec.when || '—'}
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex items-center gap-1 font-medium text-[#2563EB]">
                          {rec.type}
                          <ExternalLink className="h-3 w-3" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredRecords.length)} of{' '}
                {filteredRecords.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#475569] hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-mono text-[#111827]">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#475569] hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Incident Detail Drawer */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs"
          onClick={() => setSelectedRecordId(null)}
        >
          <div
            className="h-full w-full max-w-lg overflow-y-auto border-l border-[#E2E8F0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-[#2563EB]">
                    {selectedRecord.incidentId || selectedRecord.id}
                  </span>
                  <StatusBadge label={selectedRecord.derivedSeverity} />
                  <StatusBadge label={selectedRecord.type} variant="Medium" />
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#111827]">
                  {selectedRecord.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecordId(null)}
                className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-slate-50"
                aria-label="Close incident detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Stored Memory Record
                </div>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#111827]">
                  {selectedRecord.rawText}
                </p>
              </div>

              {selectedRecord.rootCause && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div className="font-semibold text-[#D97706]">Root Cause</div>
                  <p className="mt-1 text-[#334155]">
                    {selectedRecord.rootCause}
                  </p>
                </div>
              )}

              {selectedRecord.resolution && (
                <div className="rounded-lg border border-green-200 bg-green-50/70 p-3">
                  <div className="font-semibold text-[#16A34A]">
                    Actual Resolution
                  </div>
                  <p className="mt-1 text-[#334155]">
                    {selectedRecord.resolution}
                  </p>
                </div>
              )}

              {selectedRecord.outcome && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="font-semibold text-[#334155]">Outcome</div>
                  <p className="mt-1 text-[#475569]">
                    {selectedRecord.outcome}
                  </p>
                </div>
              )}

              {selectedRecord.lessons && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                  <div className="font-semibold text-[#2563EB]">
                    Lessons Learned
                  </div>
                  <p className="mt-1 text-[#334155]">
                    {selectedRecord.lessons}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  to="/investigation"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 font-medium text-[#334155] hover:bg-slate-50"
                >
                  Open Investigation
                </Link>
                <Link
                  to="/analyzer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Analyze Similar Incident
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
