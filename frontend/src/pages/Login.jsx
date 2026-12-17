import { motion } from 'framer-motion'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import GoogleSignInButton from '../components/auth/GoogleSignInButton'
import { useAuth } from '../contexts/AuthContext'

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9" fill="none" aria-hidden="true">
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
    </svg>
  )
}

export default function Login() {
  const { isAuthenticated, loading, signInWithGoogle, isGoogleConfigured } =
    useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const location = useLocation()

  const fromPath = location.state?.from?.pathname || '/dashboard'

  if (!loading && isAuthenticated) {
    return <Navigate to={fromPath} replace />
  }

  const handleGoogleLogin = async () => {
    setError(null)
    setSubmitting(true)
    try {
      await signInWithGoogle(fromPath)
    } catch (err) {
      setError(err.message || 'Google authentication failed.')
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8FAFC] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <div className="text-xs font-bold tracking-tight text-[#111827]">
                INCIDENT RESPONSE AGENT
              </div>
              <div className="text-[10px] font-semibold tracking-[0.16em] text-[#2563EB]">
                SRE INTELLIGENCE
              </div>
            </div>
          </div>

          <h1 className="mt-6 text-xl font-semibold text-[#111827]">
            Welcome back
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
            Sign in with your Google account to access your isolated SRE
            incident workspace and Hindsight memory bank.
          </p>

          {!isGoogleConfigured && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-[#D97706]">
              Configure <span className="font-mono">GOOGLE_CLIENT_ID</span> and{' '}
              <span className="font-mono">GOOGLE_CLIENT_SECRET</span> in backend{' '}
              <span className="font-mono">.env</span> to enable Google sign-in.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]"
            >
              {error}
            </div>
          )}

          <div className="mt-6">
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              loading={submitting}
              disabled={!isGoogleConfigured}
            />
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>
              Protected by Google OAuth 2.0, SQL user profiles &amp; backend JWT verification.
            </span>
          </div>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 text-center text-xs text-[#64748B]">
            New to the platform?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Create an account with Google
            </Link>
          </div>
        </motion.div>

        <p className="mt-5 text-center text-[11px] text-[#94A3B8]">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  )
}
