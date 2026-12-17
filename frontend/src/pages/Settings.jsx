import { Cpu, Database, LogOut, Settings as SettingsIcon, Trash2, User } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StatusBadge from '../components/common/StatusBadge'
import { useToast } from '../components/common/ToastProvider'
import { useAuth } from '../contexts/AuthContext'

const PREFS_KEY = 'ira_ui_prefs_v1'

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    return raw
      ? JSON.parse(raw)
      : { defaultRecallBudget: 'mid', compactTables: false }
  } catch {
    return { defaultRecallBudget: 'mid', compactTables: false }
  }
}

export default function Settings({
  dashboardData,
  activeInvestigation,
  onClearInvestigation,
}) {
  const { health, healthError } = dashboardData
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [prefs, setPrefs] = useState(loadPrefs)
  const [savedNotice, setSavedNotice] = useState(false)

  const updatePref = (key, value) => {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next))
      setSavedNotice(true)
      notify({
        type: 'success',
        title: 'Preference Saved',
        message: 'Interface preference updated locally.',
      })
      setTimeout(() => setSavedNotice(false), 1800)
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <SettingsIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              Application Settings
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Read-only backend configuration summary and local interface
              preferences. API keys are managed securely on the server.
            </p>
          </div>
        </div>
      </section>

      {/* User Profile Card */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="h-11 w-11 rounded-full border border-[#E2E8F0] object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[#2563EB]">
                <User className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="text-sm font-semibold text-[#111827]">
                {profile?.fullName || 'Authenticated User'}
              </div>
              <div className="text-xs text-[#64748B]">{profile?.email}</div>
              <div className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                User ID: {profile?.id || '—'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await signOut()
              navigate('/login', { replace: true })
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-100/70"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#334155]">
            <Database className="h-4 w-4 text-[#2563EB]" />
            Hindsight Memory Bank
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-[#64748B]">Bank ID</span>
              <span className="font-mono font-medium text-[#2563EB]">
                {health?.hindsight_bank_id || 'incident-response-agent'}
              </span>
            </div>
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-[#64748B]">Endpoint</span>
              <span className="font-mono text-[#111827]">
                {health?.hindsight_base_url || 'https://api.hindsight.ai'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Connection Status</span>
              <StatusBadge
                label={
                  healthError
                    ? 'Offline'
                    : health?.hindsight_configured
                      ? 'Configured'
                      : 'Unknown'
                }
                variant={
                  healthError
                    ? 'offline'
                    : health?.hindsight_configured
                      ? 'healthy'
                      : 'degraded'
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 text-xs font-semibold uppercase tracking-wider text-[#334155]">
            <Cpu className="h-4 w-4 text-[#0284C7]" />
            Groq AI Model
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-[#64748B]">Active Model</span>
              <span className="font-mono font-medium text-[#2563EB]">
                {health?.groq_model || 'openai/gpt-oss-120b'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Theme</span>
              <span className="font-medium text-[#111827]">
                Enterprise Light Mode
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
              Interface Preferences
            </h3>
            {savedNotice && <StatusBadge label="Saved" variant="healthy" />}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label
                htmlFor="pref-budget"
                className="block font-medium text-[#334155]"
              >
                Default Hindsight Recall Budget
              </label>
              <select
                id="pref-budget"
                value={prefs.defaultRecallBudget}
                onChange={(e) =>
                  updatePref('defaultRecallBudget', e.target.value)
                }
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
              >
                <option value="low">Low (Fast)</option>
                <option value="mid">Mid (Balanced)</option>
                <option value="high">High (Deep)</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <span className="text-[#334155]">Compact table density</span>
              <input
                type="checkbox"
                checked={prefs.compactTables}
                onChange={(e) => updatePref('compactTables', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
            </label>
          </div>

          <div className="border-t border-[#E2E8F0] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
              Active Investigation Session
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              {activeInvestigation?.result
                ? `Active ID: ${activeInvestigation.result.incident_id}`
                : 'No active investigation stored in session.'}
            </p>
            <button
              type="button"
              disabled={!activeInvestigation}
              onClick={() => {
                onClearInvestigation?.()
                notify({
                  type: 'info',
                  title: 'Session Cleared',
                  message: 'Active investigation removed from session.',
                })
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-100/70 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Session Investigation
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
