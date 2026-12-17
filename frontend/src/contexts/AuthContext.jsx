import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  AUTH_TOKEN_KEY,
  exchangeGoogleCode,
  fetchCurrentUser,
  fetchGoogleAuthConfig,
} from '../services/api'

const AuthContext = createContext(null)
const OAUTH_STATE_KEY = 'ira_oauth_state'
const POST_AUTH_REDIRECT_KEY = 'ira_post_auth_redirect'

function mapUserToProfile(user) {
  if (!user) return null
  return {
    id: user.user_id,
    email: user.email || '',
    fullName: user.full_name || user.email?.split('@')[0] || 'Engineer',
    avatarUrl: user.avatar_url || '',
    workspaceBankId: user.workspace_bank_id,
    createdAt: user.created_at || null,
    lastSignInAt: user.last_login_at || null,
    status: user.status || 'active',
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [googleClientId, setGoogleClientId] = useState(
    (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim() || null,
  )
  const [isGoogleConfigured, setIsGoogleConfigured] = useState(
    Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()),
  )
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState(null)

  useEffect(() => {
    let mounted = true

    async function bootstrapAuth() {
      try {
        const cfg = await fetchGoogleAuthConfig()
        if (mounted && cfg?.configured && cfg?.client_id) {
          setGoogleClientId(cfg.client_id)
          setIsGoogleConfigured(true)
        }
      } catch {
        // Fallback to VITE_GOOGLE_CLIENT_ID if backend unreachable
      }

      const token = localStorage.getItem(AUTH_TOKEN_KEY)
      if (!token) {
        if (mounted) setLoading(false)
        return
      }

      try {
        const verifiedUser = await fetchCurrentUser()
        if (mounted) {
          setUser(verifiedUser)
        }
      } catch {
        localStorage.removeItem(AUTH_TOKEN_KEY)
        if (mounted) {
          setUser(null)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    bootstrapAuth()
    return () => {
      mounted = false
    }
  }, [])

  const signInWithGoogle = useCallback(
    async (nextPath = '/dashboard') => {
      setAuthError(null)
      let clientId = googleClientId
      if (!clientId) {
        try {
          const cfg = await fetchGoogleAuthConfig()
          if (cfg?.configured && cfg?.client_id) {
            clientId = cfg.client_id
            setGoogleClientId(cfg.client_id)
            setIsGoogleConfigured(true)
          }
        } catch {
          // Handled below
        }
      }

      if (!clientId) {
        const msg =
          'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend .env.'
        setAuthError(msg)
        throw new Error(msg)
      }

      const csrfState =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`

      try {
        sessionStorage.setItem(OAUTH_STATE_KEY, csrfState)
        sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, nextPath)
      } catch {
        // Ignore storage errors
      }

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: `${window.location.origin}/auth/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'select_account',
        state: csrfState,
      })

      window.location.assign(
        `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      )
    },
    [googleClientId],
  )

  const completeGoogleLogin = useCallback(async (code, returnedState) => {
    setAuthError(null)
    const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY)
    sessionStorage.removeItem(OAUTH_STATE_KEY)

    if (expectedState && returnedState !== expectedState) {
      throw new Error('Invalid OAuth state parameter. Please try signing in again.')
    }

    const redirectUri = `${window.location.origin}/auth/callback`
    const data = await exchangeGoogleCode(code, redirectUri)

    localStorage.setItem(AUTH_TOKEN_KEY, data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const signOut = useCallback(async () => {
    setAuthError(null)
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY)
      sessionStorage.removeItem('ira_active_investigation_v1')
      sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
      sessionStorage.removeItem(OAUTH_STATE_KEY)
    } catch {
      // Ignore storage errors
    }
    setUser(null)
  }, [])

  const profile = useMemo(() => mapUserToProfile(user), [user])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      authError,
      isAuthenticated: Boolean(user),
      isGoogleConfigured,
      signInWithGoogle,
      completeGoogleLogin,
      signOut,
    }),
    [
      user,
      profile,
      loading,
      authError,
      isGoogleConfigured,
      signInWithGoogle,
      completeGoogleLogin,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
