import { motion } from 'framer-motion'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

const ROUTE_TITLES = {
  '/dashboard': 'Overview',
  '/analyzer': 'Incident Analyzer',
  '/investigation': 'Investigation',
  '/memory': 'Memory Explorer',
  '/history': 'Incident History',
  '/learning': 'AI Learning',
  '/health': 'System Health',
  '/docs': 'API Documentation',
  '/settings': 'Settings',
}

export default function MainLayout({ dashboardData }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Page Not Found'
  const { health, healthError, historyError, loading } = dashboardData

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#111827]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        health={health}
        healthError={healthError}
        historyError={historyError}
        loading={loading}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileOpen(true)}
          health={health}
          healthError={healthError}
          historyError={historyError}
          loading={loading}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="mx-auto max-w-7xl"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}
