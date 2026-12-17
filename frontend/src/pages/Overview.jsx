import {
  AlertOctagon,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Flame,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/common/StatusBadge'
import IncidentActivityChart from '../components/dashboard/IncidentActivityChart'
import IntelligencePanel from '../components/dashboard/IntelligencePanel'
import MetricCard from '../components/dashboard/MetricCard'
import QuickActions from '../components/dashboard/QuickActions'
import RecentIncidents from '../components/dashboard/RecentIncidents'
import SeverityChart from '../components/dashboard/SeverityChart'

export default function Overview({ dashboardData }) {
  const {
    health,
    history,
    healthError,
    historyError,
    loading,
    lastSyncedAt,
    refresh,
  } = dashboardData

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const systemBadge = loading
    ? { label: 'Checking Systems...', variant: 'Investigating' }
    : healthError || !health
      ? { label: 'Backend Unreachable', variant: 'offline' }
      : health.status === 'healthy'
        ? { label: 'All Systems Operational', variant: 'healthy' }
        : { label: 'System Degraded', variant: 'degraded' }

  const memoryCount =
    typeof history?.count === 'number' ? String(history.count) : '—'

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
              <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
              {formattedDate}
            </span>
            <StatusBadge
              label={systemBadge.label}
              variant={systemBadge.variant}
              dot
            />
          </div>
          <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-[#111827] sm:text-2xl">
            Good morning, Engineer
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Monitor incidents, investigate failures, and learn from historical
            Hindsight intelligence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <Link
            to="/analyzer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Analyze New Incident
          </Link>
        </div>
      </section>

      {healthError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626]"
        >
          <span className="font-semibold">Backend Connection Error:</span>{' '}
          {healthError}
        </div>
      )}

      {/* Key Metric Cards */}
      <section
        aria-label="Key Metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          title="Total Incidents"
          value="19"
          subtitle="Demonstration count until incident DB is added"
          icon={Flame}
          badgeLabel="Demo Data"
          badgeVariant="Demo"
          accentClass="text-[#0284C7] bg-sky-50 border-sky-200/80"
        />
        <MetricCard
          title="Critical Incidents"
          value="2"
          subtitle="Demonstration count across P1 services"
          icon={AlertOctagon}
          badgeLabel="Demo Data"
          badgeVariant="Demo"
          accentClass="text-[#DC2626] bg-red-50 border-red-200/80"
        />
        <MetricCard
          title="Resolved Incidents"
          value="17"
          subtitle="Demonstration count with verified postmortems"
          icon={CheckCircle2}
          badgeLabel="Demo Data"
          badgeVariant="Demo"
          accentClass="text-[#16A34A] bg-green-50 border-green-200/80"
        />
        <MetricCard
          title="Historical Memories"
          value={memoryCount}
          subtitle={
            historyError
              ? 'Hindsight Cloud unreachable'
              : 'Live count from Hindsight /history'
          }
          icon={BrainCircuit}
          badgeLabel={historyError ? 'Offline' : 'Live API'}
          badgeVariant={historyError ? 'offline' : 'healthy'}
          accentClass="text-[#2563EB] bg-blue-50 border-blue-200/80"
        />
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SeverityChart />
        </div>
        <div className="lg:col-span-7">
          <IncidentActivityChart />
        </div>
      </section>

      {/* AI Intelligence Panel */}
      <section>
        <IntelligencePanel
          health={health}
          history={history}
          healthError={healthError}
          historyError={historyError}
          lastSyncedAt={lastSyncedAt}
          loading={loading}
        />
      </section>

      {/* Recent Incidents Table */}
      <section>
        <RecentIncidents
          history={history}
          historyError={historyError}
          loading={loading}
        />
      </section>

      {/* Quick Actions */}
      <section>
        <QuickActions />
      </section>
    </div>
  )
}
