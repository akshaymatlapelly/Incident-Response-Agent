import { motion } from 'framer-motion'
import {
  ArrowRight,
  BrainCircuit,
  Cpu,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleSignInButton from '../components/auth/GoogleSignInButton'
import { useAuth } from '../contexts/AuthContext'

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" fill="none" aria-hidden="true">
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

const FEATURES = [
  {
    icon: BrainCircuit,
    title: 'Persistent Hindsight Memory',
    description:
      'Every verified incident resolution is stored in your isolated Hindsight Cloud memory bank and recalled automatically during future outages.',
  },
  {
    icon: Cpu,
    title: 'Groq-Accelerated Root Cause Analysis',
    description:
      'Separates directly confirmed log facts from AI hypotheses, surfacing probable root causes and safe troubleshooting steps.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-in-the-Loop Governance',
    description:
      'Unverified AI guesses are never auto-saved. Engineers review, edit, and approve resolutions before retaining them to memory.',
  },
  {
    icon: Lock,
    title: 'Isolated User Workspaces',
    description:
      'Public Google OAuth registration with SQL user accounts, JWT verification, and per-user Hindsight memory bank isolation.',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Ingest Incident & Logs',
    text: 'Submit production logs and symptoms. Sensitive credentials are automatically redacted before analysis.',
  },
  {
    step: '02',
    title: 'Recall Historical Context',
    text: 'Hindsight Cloud searches your workspace memory for past outages, root causes, and verified fixes.',
  },
  {
    step: '03',
    title: 'Analyze, Approve & Retain',
    text: 'Groq AI synthesizes evidence with memory. Once you verify the fix, it is saved to strengthen future responses.',
  },
]

export default function Landing() {
  const { isAuthenticated, signInWithGoogle, isGoogleConfigured } = useAuth()
  const [authLoading, setAuthLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const handleGoogleContinue = async () => {
    setError(null)
    setAuthLoading(true)
    try {
      await signInWithGoogle('/dashboard')
    } catch (err) {
      setError(err.message || 'Unable to start Google sign-in.')
      setAuthLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <div>
              <div className="text-xs font-bold tracking-tight text-[#111827]">
                INCIDENT RESPONSE AGENT
              </div>
              <div className="text-[10px] font-semibold tracking-[0.16em] text-[#2563EB]">
                SRE INTELLIGENCE PLATFORM
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#334155] hover:bg-slate-50"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-medium text-[#2563EB]">
            <Sparkles className="h-4 w-4" />
            AI-Powered Site Reliability Engineering Intelligence
          </div>

          <h1 className="mt-7 text-4xl font-bold tracking-tight text-[#111827] sm:text-6xl sm:leading-[1.1]">
            Smarter Incident Response. Powered by AI Memory.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[#64748B] sm:text-xl">
            Diagnose production outages faster with Groq AI and persistent
            Hindsight Cloud memory. Every engineer-verified resolution becomes
            institutional intelligence for your workspace.
          </p>

          {error && (
            <div className="mx-auto mt-6 max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          <div className="mx-auto mt-9 flex max-w-lg flex-col items-center gap-3.5 sm:flex-row sm:justify-center">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-7 py-3.5 text-base font-semibold text-white shadow-xs hover:bg-[#1D4ED8] sm:w-auto"
              >
                Go to Overview Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <div className="w-full sm:w-64">
                  <GoogleSignInButton
                    onClick={handleGoogleContinue}
                    loading={authLoading}
                    disabled={!isGoogleConfigured}
                  />
                </div>
                <Link
                  to="/login"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-6 py-2.5 text-sm font-medium text-[#334155] hover:bg-slate-50 sm:w-auto"
                >
                  Login
                </Link>
              </>
            )}
          </div>

          {!isGoogleConfigured && !isAuthenticated && (
            <p className="mt-3 text-xs text-[#D97706]">
              Google OAuth credentials not yet configured in backend{' '}
              <span className="font-mono">.env</span>.
            </p>
          )}
        </motion.div>
      </section>

      {/* Features Overview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                whileHover={{ y: -3 }}
                className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs transition-shadow hover:shadow-md"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#111827]">
                  {feat.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  {feat.description}
                </p>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-2xs"
        >
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold text-[#111827]">
              How It Works
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              A closed-loop incident intelligence workflow with strict human
              verification.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3, delay: idx * 0.08 }}
                whileHover={{ y: -2 }}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 transition-shadow hover:shadow-xs"
              >
                <span className="font-mono text-xs font-semibold text-[#2563EB]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-[#111827]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                  {item.text}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="mt-12 border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
          <div>
            © {new Date().getFullYear()} Incident Response Agent. AI-Powered SRE
            Intelligence Platform.
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-[#111827]">
              Login
            </Link>
            <Link to="/register" className="hover:text-[#111827]">
              Register
            </Link>
            <a href="#top" className="hover:text-[#111827]">
              Privacy &amp; Terms
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
