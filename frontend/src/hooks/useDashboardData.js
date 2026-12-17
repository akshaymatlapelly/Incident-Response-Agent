import { useCallback, useEffect, useState } from 'react'
import { fetchIncidentHistory, fetchSystemHealth } from '../services/api'

export function useDashboardData(isAuthenticated = false) {
  const [health, setHealth] = useState(null)
  const [history, setHistory] = useState(null)
  const [healthError, setHealthError] = useState(null)
  const [historyError, setHistoryError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState(null)

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setHealth(null)
      setHistory(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setHealthError(null)
    setHistoryError(null)

    const [healthRes, historyRes] = await Promise.allSettled([
      fetchSystemHealth(),
      fetchIncidentHistory(),
    ])

    if (healthRes.status === 'fulfilled') {
      setHealth(healthRes.value)
    } else {
      setHealth(null)
      setHealthError(healthRes.reason?.message || 'Health check failed.')
    }

    if (historyRes.status === 'fulfilled') {
      setHistory(historyRes.value)
    } else {
      setHistory(null)
      setHistoryError(historyRes.reason?.message || 'History fetch failed.')
    }

    setLastSyncedAt(new Date())
    setLoading(false)
  }, [isAuthenticated])

  useEffect(() => {
    refresh()
  }, [refresh])

  return {
    health,
    history,
    healthError,
    historyError,
    loading,
    lastSyncedAt,
    refresh,
  }
}
