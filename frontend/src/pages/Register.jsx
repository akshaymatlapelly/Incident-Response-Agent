import { motion } from 'framer-motion'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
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

export default function Register() {
  const { isAuthenticated, loading, signInWithGoogle, isGoogleConfigured } =
    useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (!loading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleGoogleRegister = async () => {
    setError(null)
    setSubmitting(true)
    try {
      await signInWithGoogle('/dashboard')
    } catch (err) {
      setError(err.message || 'Google registration failed.')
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
                PUBLIC REGISTRATION
              </div>
            </div>
          </div>

          <h1 className="mt-6 text-xl font-semibold text-[#111827]">
            Create your account
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
            Open registration — anyone can sign up with Google. Your account and
            isolated Hindsight memory workspace are provisioned automatically.
          </p>

          <ul className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              Instant account creation — no invitation required
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              Dedicated isolated Hindsight memory bank
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              Full access to Groq AI incident analysis
            </li>
          </ul>

          {!isGoogleConfigured && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-[#D97706]">
              Configure <span className="font-mono">GOOGLE_CLIENT_ID</span> and{' '}
              <span className="font-mono">GOOGLE_CLIENT_SECRET</span> in backend{' '}
              <span className="font-mono">.env</span> to enable Google
              registration.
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
              onClick={handleGoogleRegister}
              loading={submitting}
              disabled={!isGoogleConfigured}
              label="Continue with Google"
            />
          </div>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 text-center text-xs text-[#64748B]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Sign in
            </Link>
          </div>
        </motion.div>

        <p className="mt-5 text-center text-[11px] text-[#94A3B8]">
          By creating an account, you agree to our Terms of Service and Privacy
          Policy.
        </p>
      </div>
    </div>
  )
}
