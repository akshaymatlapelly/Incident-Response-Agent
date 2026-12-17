import { Bell, ChevronDown, LogOut, Menu, Search, Settings } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import StatusBadge from '../common/StatusBadge'

export default function Topbar({
  pageTitle,
  onOpenMobileMenu,
  health,
  healthError,
  historyError,
  loading,
}) {
  const [searchValue, setSearchValue] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()

  const initials = (profile?.fullName || 'SR')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleLogout = async () => {
    setShowProfileMenu(false)
    await signOut()
    navigate('/login', { replace: true })
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const trimmed = searchValue.trim()
    if (trimmed) {
      navigate(`/history?q=${encodeURIComponent(trimmed)}`)
    } else {
      navigate('/history')
    }
  }

  let backendLabel = 'Checking...'
  let backendVariant = 'Investigating'
  if (!loading) {
    if (healthError || !health) {
      backendLabel = 'Backend Offline'
      backendVariant = 'offline'
    } else if (health.status === 'healthy') {
      backendLabel = 'Backend Healthy'
      backendVariant = 'healthy'
    } else {
      backendLabel = 'Backend Degraded'
      backendVariant = 'degraded'
    }
  }

  const hindsightOk = !loading && Boolean(health?.hindsight_configured) && !historyError

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-md sm:px-6">
      {/* Left: mobile menu + breadcrumb & title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:bg-slate-50 hover:text-[#111827] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <span>Platform</span>
            <span>/</span>
            <span className="truncate font-medium text-[#475569]">
              {pageTitle}
            </span>
          </div>
          <h1 className="truncate text-sm font-semibold text-[#111827] sm:text-base">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Center: Global search */}
      <form
        onSubmit={handleSearchSubmit}
        className="hidden md:flex flex-1 max-w-md items-center"
      >
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search historical incidents or error patterns..."
            aria-label="Global incident search"
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>
      </form>

      {/* Right: Backend & Hindsight status, notifications, user */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <div className="hidden sm:flex items-center gap-2">
          <StatusBadge label={backendLabel} variant={backendVariant} dot />
          <StatusBadge
            label={
              loading
                ? 'Hindsight...'
                : hindsightOk
                  ? 'Hindsight Ready'
                  : 'Hindsight Offline'
            }
            variant={
              loading ? 'Investigating' : hindsightOk ? 'healthy' : 'offline'
            }
            dot
          />
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((prev) => !prev)
              setShowProfileMenu(false)
            }}
            className="relative rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:bg-slate-50 hover:text-[#111827] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {healthError && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-lg">
              <div className="text-xs font-semibold text-[#111827]">
                System Telemetry
              </div>
              <div className="mt-2 space-y-1.5 text-xs text-[#64748B]">
                {healthError ? (
                  <p className="text-[#DC2626]">{healthError}</p>
                ) : health ? (
                  <>
                    <p>
                      API Status:{' '}
                      <span className="font-medium text-[#111827]">
                        {health.status}
                      </span>
                    </p>
                    <p>
                      Groq Model:{' '}
                      <span className="font-mono text-[#2563EB]">
                        {health.groq_model}
                      </span>
                    </p>
                    <p>
                      Hindsight Bank:{' '}
                      <span className="font-mono text-[#111827]">
                        {health.hindsight_bank_id}
                      </span>
                    </p>
                  </>
                ) : (
                  <p>Checking backend connectivity...</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User profile dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev)
              setShowNotifications(false)
            }}
            className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#111827] hover:bg-slate-50 transition-colors"
            aria-label="User profile menu"
          >
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="h-5 w-5 rounded-full border border-[#E2E8F0] object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-[10px] font-semibold text-[#2563EB]">
                {initials}
              </span>
            )}
            <span className="hidden md:inline max-w-[120px] truncate font-medium">
              {profile?.fullName || 'Account'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg text-xs">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] px-2.5 py-2.5">
                {profile?.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="h-8 w-8 rounded-full border border-[#E2E8F0] object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-[#2563EB]">
                    {initials}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#111827]">
                    {profile?.fullName || 'Authenticated User'}
                  </div>
                  <div className="truncate text-[11px] text-[#64748B]">
                    {profile?.email || ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false)
                  navigate('/settings')
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#475569] hover:bg-slate-50 hover:text-[#111827]"
              >
                <Settings className="h-3.5 w-3.5" />
                Account Settings
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#DC2626] hover:bg-red-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
