import { ArrowUpDown, ExternalLink, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../common/EmptyState'
import LoadingState from '../common/LoadingState'
import StatusBadge from '../common/StatusBadge'

function mapMemoryToRow(item, index) {
  const text = item.text || ''
  const lower = text.toLowerCase()
  let severity = 'Medium'
  if (
    lower.includes('critical') ||
    lower.includes('504') ||
    lower.includes('outage')
  ) {
    severity = 'Critical'
  } else if (lower.includes('high latency') || lower.includes('exhaustion')) {
    severity = 'High'
  } else if (lower.includes('normal') || lower.includes('observation')) {
    severity = 'Low'
  }

  const service =
    lower.includes('database') || lower.includes('pool')
      ? 'postgres-pool'
      : lower.includes('redis')
        ? 'redis-session'
        : 'production-api'

  return {
    fullId: item.id ? String(item.id) : `mem-${index + 1}`,
    id: item.id ? String(item.id).slice(0, 8) : `mem-${index + 1}`,
    title: text.length > 76 ? `${text.slice(0, 76)}...` : text,
    severity,
    service,
    status: 'Resolved',
    updated: item.type ? `Memory (${item.type})` : 'Hindsight',
  }
}

export default function RecentIncidents({ history, historyError, loading }) {
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('All')
  const [sortAsc, setSortAsc] = useState(false)

  const rows = useMemo(() => {
    const items = history?.items || []
    return items.map(mapMemoryToRow)
  }, [history])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = rows.filter((row) => {
      const matchesQuery =
        !q ||
        row.title.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        row.service.toLowerCase().includes(q)
      const matchesSeverity =
        severityFilter === 'All' || row.severity === severityFilter
      return matchesQuery && matchesSeverity
    })
    return sortAsc
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list
  }, [rows, search, severityFilter, sortAsc])

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#111827]">
              Recent Incidents &amp; Recalled Memories
            </h3>
            {!historyError && history && (
              <StatusBadge label="Live Hindsight" variant="healthy" />
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Retrieved from Hindsight Cloud persistent memory bank
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter incidents..."
              aria-label="Filter recent incidents"
              className="w-44 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#2563EB] focus:outline-none"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Sort
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState
          rows={4}
          label="Fetching incident memories from Hindsight..."
        />
      ) : historyError ? (
        <EmptyState
          title="Backend Memory Unavailable"
          description={historyError}
        />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          title="No matching incidents"
          description="Try clearing your search filter or analyze a new incident."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                <th className="py-2.5 pr-4 font-semibold">Incident ID</th>
                <th className="py-2.5 pr-4 font-semibold">Incident Title</th>
                <th className="py-2.5 pr-4 font-semibold">Severity</th>
                <th className="py-2.5 pr-4 font-semibold">Service</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 pr-4 font-semibold">Last Updated</th>
                <th className="py-2.5 text-right font-semibold">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredRows.slice(0, 6).map((row) => (
                <tr
                  key={row.fullId}
                  className="transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3 pr-4 font-mono font-medium text-[#2563EB]">
                    {row.id}
                  </td>
                  <td className="max-w-xs truncate py-3 pr-4 font-medium text-[#111827]">
                    {row.title}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge label={row.severity} />
                  </td>
                  <td className="py-3 pr-4 font-mono text-[#64748B]">
                    {row.service}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge label={row.status} dot />
                  </td>
                  <td className="py-3 pr-4 text-[#64748B]">{row.updated}</td>
                  <td className="py-3 text-right">
                    <Link
                      to={`/history?id=${encodeURIComponent(row.fullId)}`}
                      className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                    >
                      Inspect
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
