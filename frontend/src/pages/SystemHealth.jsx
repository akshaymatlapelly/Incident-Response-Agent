import { Activity, Cpu, Database, RefreshCw, Server } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import StatusBadge from '../components/common/StatusBadge'
import { useToast } from '../components/common/ToastProvider'
import { fetchSystemHealth } from '../services/api'

export default function SystemHealth({ dashboardData }) {
  const { notify } = useToast()
  const [health, setHealth] = useState(dashboardData?.health || null)
  const [error, setError] = useState(dashboardData?.healthError || null)
  const [loading, setLoading] = useState(false)
  const [latencyMs, setLatencyMs] = useState(null)
  const [lastCheckedAt, setLastCheckedAt] = useState(
    dashboardData?.lastSyncedAt || null,
  )
  const [autoPoll, setAutoPoll] = useState(false)

  const checkHealth = useCallback(async () => {
    setLoading(true)
    setError(null)
    const started = performance.now()
    try {
      const data = await fetchSystemHealth()
      setHealth(data)
      setLatencyMs(Math.round(performance.now() - started))
      setLastCheckedAt(new Date())
      notify({
        type: 'success',
        title: 'Health Check Passed',
        message: `Backend status: ${data.status}`,
      })
    } catch (err) {
      const msg = err.message || 'Unable to reach backend health endpoint.'
      setHealth(null)
      setLatencyMs(null)
      setError(msg)
      notify({
        type: 'error',
        title: 'Health Check Failed',
        message: msg,
      })
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    if (!autoPoll) return undefined
    const timer = setInterval(() => {
      checkHealth()
    }, 30000)
    return () => clearInterval(timer)
  }, [autoPoll, checkHealth])

  const backendHealthy = Boolean(health) && !error
  const groqHealthy = backendHealthy && Boolean(health?.groq_configured)
  const hindsightHealthy =
    backendHealthy && Boolean(health?.hindsight_configured)

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[#111827]">
                System Health &amp; Diagnostics
              </h2>
              <StatusBadge
                label={
                  error
                    ? 'Offline'
                    : health?.status === 'healthy'
                      ? 'Healthy'
                      : health
                        ? 'Degraded'
                        : 'Checking...'
                }
                variant={
                  error
                    ? 'offline'
                    : health?.status === 'healthy'
                      ? 'healthy'
                      : 'degraded'
                }
                dot
              />
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Real-time configuration and availability from{' '}
              <span className="font-mono text-[#111827]">
                GET /api/incidents/health
              </span>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => setAutoPoll(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
            />
            Auto-refresh (30s)
          </label>

          <button
            type="button"
            onClick={checkHealth}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh Health
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626]"
        >
          <span className="font-semibold">Health Check Error:</span> {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Server className="h-4 w-4 text-[#2563EB]" />
              FastAPI Backend
            </div>
            <StatusBadge
              label={backendHealthy ? 'Online' : 'Offline'}
              variant={backendHealthy ? 'healthy' : 'offline'}
              dot
            />
          </div>
          <div className="mt-4 space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Service Status</span>
              <span className="font-mono font-medium text-[#111827]">
                {health?.status || 'unreachable'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Response Latency</span>
              <span className="font-mono font-medium text-[#111827]">
                {latencyMs !== null ? `${latencyMs} ms` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Last Successful Check</span>
              <span className="font-mono font-medium text-[#111827]">
                {lastCheckedAt ? lastCheckedAt.toLocaleTimeString() : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Cpu className="h-4 w-4 text-[#0284C7]" />
              Groq AI Engine
            </div>
            <StatusBadge
              label={
                error
                  ? 'Unknown'
                  : groqHealthy
                    ? 'Configured'
                    : 'Not Configured'
              }
              variant={
                error ? 'offline' : groqHealthy ? 'healthy' : 'degraded'
              }
              dot
            />
          </div>
          <div className="mt-4 space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>API Key Configured</span>
              <span className="font-mono font-medium text-[#111827]">
                {health ? String(health.groq_configured) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Selected Model</span>
              <span className="font-mono font-medium text-[#2563EB]">
                {health?.groq_model || '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Database className="h-4 w-4 text-[#16A34A]" />
              Hindsight Cloud Memory
            </div>
            <StatusBadge
              label={
                error
                  ? 'Unknown'
                  : hindsightHealthy
                    ? 'Configured'
                    : 'Not Configured'
              }
              variant={
                error ? 'offline' : hindsightHealthy ? 'healthy' : 'degraded'
              }
              dot
            />
          </div>
          <div className="mt-4 space-y-2 text-xs text-[#64748B]">
            <div className="flex justify-between">
              <span>Credentials Configured</span>
              <span className="font-mono font-medium text-[#111827]">
                {health ? String(health.hindsight_configured) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Memory Bank ID</span>
              <span className="font-mono font-medium text-[#2563EB]">
                {health?.hindsight_bank_id || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Endpoint</span>
              <span className="truncate font-mono font-medium text-[#111827]">
                {health?.hindsight_base_url || '—'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
