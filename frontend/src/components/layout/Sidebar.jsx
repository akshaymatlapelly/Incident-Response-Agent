import {
  Activity,
  BookOpen,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  History,
  LayoutDashboard,
  SearchCode,
  Settings,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'

const NAV_GROUPS = [
  {
    heading: 'WORKSPACE',
    items: [
      { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Incident Analyzer', to: '/analyzer', icon: Cpu },
      { label: 'Investigation', to: '/investigation', icon: SearchCode },
    ],
  },
  {
    heading: 'INTELLIGENCE',
    items: [
      { label: 'Memory Explorer', to: '/memory', icon: BrainCircuit },
      { label: 'Incident History', to: '/history', icon: History },
      { label: 'AI Learning', to: '/learning', icon: Clock },
    ],
  },
  {
    heading: 'SYSTEM',
    items: [
      { label: 'System Health', to: '/health', icon: Activity },
      { label: 'API Documentation', to: '/docs', icon: BookOpen },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
]

function BrandLogo() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="h-8 w-8 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8"
        className="fill-[#2563EB] stroke-[#1D4ED8]"
        strokeWidth="1.5"
      />
      <path
        d="M8 17h4.2l2.3-5.5 3.2 9.5 2.3-4H24"
        className="stroke-white"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="17" r="1.5" className="fill-blue-100" />
    </svg>
  )
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  health,
  healthError,
  historyError,
  loading,
}) {
  const { profile } = useAuth()
  const initials = (profile?.fullName || 'SR')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const backendOnline = !loading && Boolean(health) && !healthError
  const hindsightOnline =
    !loading && Boolean(health?.hindsight_configured) && !historyError

  const linkClasses = ({ isActive }) =>
    `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${
      isActive
        ? 'bg-blue-50 text-[#2563EB] border border-blue-200/80 shadow-2xs'
        : 'text-[#64748B] border border-transparent hover:bg-slate-50 hover:text-[#111827]'
    }`

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col border-r border-[#E2E8F0] bg-white">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <BrandLogo />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-xs font-bold tracking-tight text-[#111827]">
                INCIDENT RESPONSE
              </div>
              <div className="truncate text-[10px] font-semibold tracking-[0.16em] text-[#2563EB]">
                SRE INTELLIGENCE
              </div>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#111827]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#111827] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
        aria-label="Primary"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            {(!collapsed || isMobile) && (
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
                {group.heading}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={isMobile ? onCloseMobile : undefined}
                  className={linkClasses}
                  title={collapsed && !isMobile ? item.label : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Connection Status & Profile */}
      <div className="border-t border-[#E2E8F0] p-3">
        {(!collapsed || isMobile) && (
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#64748B]">Backend API</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111827]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    loading
                      ? 'bg-blue-500 animate-pulse'
                      : backendOnline
                        ? 'bg-[#16A34A]'
                        : 'bg-[#DC2626]'
                  }`}
                />
                {loading ? 'Checking' : backendOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#64748B]">Hindsight</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111827]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    loading
                      ? 'bg-blue-500 animate-pulse'
                      : hindsightOnline
                        ? 'bg-[#16A34A]'
                        : 'bg-[#DC2626]'
                  }`}
                />
                {loading
                  ? 'Checking'
                  : hindsightOnline
                    ? 'Connected'
                    : 'Offline'}
              </span>
            </div>

            <div className="flex items-center gap-2.5 border-t border-[#E2E8F0] pt-2.5">
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName}
                  className="h-7 w-7 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-semibold text-[#2563EB]">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[#111827]">
                  {profile?.fullName || 'Authenticated User'}
                </div>
                <div className="truncate text-[11px] text-[#64748B]">
                  {profile?.email || 'SRE Operations'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`fixed inset-y-0 left-0 z-30 transition-all duration-200 ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {sidebarContent(false)}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent(true)}
          </div>
        </div>
      )}
    </>
  )
}
