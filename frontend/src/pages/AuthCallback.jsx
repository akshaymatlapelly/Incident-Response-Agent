import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function AuthCallback() {
  const navigate = useNavigate()
  const { completeGoogleLogin } = useAuth()
  const [status, setStatus] = useState('processing')
  const [errorMessage, setErrorMessage] = useState(null)
  const handledRef = useRef(false)

  useEffect(() => {
    if (handledRef.current) return
    handledRef.current = true

    async function handleCallback() {
      const params = new URLSearchParams(window.location.search)
      const oauthError = params.get('error')
      const oauthErrorDesc = params.get('error_description')

      if (oauthError) {
        setStatus('error')
        setErrorMessage(
          oauthError === 'access_denied'
            ? 'Google authentication was cancelled.'
            : oauthErrorDesc || 'Invalid OAuth response received from Google.',
        )
        return
      }

      const code = params.get('code')
      const state = params.get('state')

      if (!code) {
        setStatus('error')
        setErrorMessage('Missing authorization code in Google OAuth callback.')
        return
      }

      try {
        await completeGoogleLogin(code, state)
        setStatus('success')

        let nextPath = '/dashboard'
        try {
          const stored = sessionStorage.getItem('ira_post_auth_redirect')
          if (stored && stored.startsWith('/')) {
            nextPath = stored
          }
          sessionStorage.removeItem('ira_post_auth_redirect')
        } catch {
          // Ignore storage errors
        }
        navigate(nextPath, { replace: true })
      } catch (err) {
        setStatus('error')
        setErrorMessage(
          err?.message || 'Unable to complete Google sign-in. Please try again.',
        )
      }
    }

    handleCallback()
  }, [completeGoogleLogin, navigate])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
        {status === 'processing' && (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" />
            <h1 className="mt-4 text-base font-semibold text-[#111827]">
              Completing Google Sign-In
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Verifying your Google identity and provisioning your SQL workspace...
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A]" />
            <h1 className="mt-4 text-base font-semibold text-[#111827]">
              Authenticated
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Redirecting to your Overview Dashboard...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-4 text-base font-semibold text-[#111827]">
              Authentication Failed
            </h1>
            <p className="mt-1.5 text-xs text-[#64748B]">{errorMessage}</p>
            <div className="mt-6 flex justify-center gap-2.5">
              <Link
                to="/login"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Try Again
              </Link>
              <Link
                to="/"
                className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-medium text-[#334155] hover:bg-slate-50"
              >
                Return Home
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
