import { useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/auth/ProtectedRoute'
import { ToastProvider } from './components/common/ToastProvider'
import MainLayout from './components/layout/MainLayout'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { useDashboardData } from './hooks/useDashboardData'
import Analyzer from './pages/Analyzer'
import AuthCallback from './pages/AuthCallback'
import Docs from './pages/Docs'
import History from './pages/History'
import Investigation from './pages/Investigation'
import Landing from './pages/Landing'
import Learning from './pages/Learning'
import Login from './pages/Login'
import Memory from './pages/Memory'
import NotFound from './pages/NotFound'
import Overview from './pages/Overview'
import Register from './pages/Register'
import Settings from './pages/Settings'
import SystemHealth from './pages/SystemHealth'

const STORAGE_KEY = 'ira_active_investigation_v1'

function loadStoredInvestigation() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function AppRoutes() {
  const { isAuthenticated } = useAuth()
  const dashboardData = useDashboardData(isAuthenticated)
  const [activeInvestigation, setActiveInvestigation] = useState(
    loadStoredInvestigation,
  )

  const updateInvestigation = (next) => {
    setActiveInvestigation(next)
    try {
      if (next) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } else {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  const handleResolutionComplete = (resolutionResult, resolutionMeta) => {
    if (!activeInvestigation) return
    updateInvestigation({
      ...activeInvestigation,
      result: {
        ...activeInvestigation.result,
        retained_to_memory: Boolean(resolutionResult?.retained),
      },
      resolutionResult,
      resolutionMeta,
    })
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/auth/callback" element={<AuthCallback />} />

      {/* Protected authenticated workspace */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout dashboardData={dashboardData} />
          </ProtectedRoute>
        }
      >
        <Route
          path="/dashboard"
          element={<Overview dashboardData={dashboardData} />}
        />
        <Route
          path="/analyzer"
          element={
            <Analyzer
              activeInvestigation={activeInvestigation}
              onAnalysisComplete={updateInvestigation}
              onResolutionComplete={handleResolutionComplete}
              onClearInvestigation={() => updateInvestigation(null)}
              onRefreshDashboard={dashboardData.refresh}
            />
          }
        />
        <Route
          path="/investigation"
          element={
            <Investigation
              activeInvestigation={activeInvestigation}
              onResolutionComplete={handleResolutionComplete}
              onRefreshDashboard={dashboardData.refresh}
            />
          }
        />
        <Route
          path="/memory"
          element={<Memory dashboardData={dashboardData} />}
        />
        <Route
          path="/history"
          element={<History dashboardData={dashboardData} />}
        />
        <Route
          path="/learning"
          element={<Learning dashboardData={dashboardData} />}
        />
        <Route
          path="/health"
          element={<SystemHealth dashboardData={dashboardData} />}
        />
        <Route path="/docs" element={<Docs />} />
        <Route
          path="/settings"
          element={
            <Settings
              dashboardData={dashboardData}
              activeInvestigation={activeInvestigation}
              onClearInvestigation={() => updateInvestigation(null)}
            />
          }
        />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
