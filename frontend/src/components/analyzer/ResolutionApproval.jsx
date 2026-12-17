import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { resolveIncident } from '../../services/api'
import StatusBadge from '../common/StatusBadge'
import { useToast } from '../common/ToastProvider'

export default function ResolutionApproval({
  result,
  resolutionResult,
  onResolved,
}) {
  const analysis = result?.analysis
  const { notify } = useToast()
  const [actualResolution, setActualResolution] = useState(
    analysis?.suggested_resolution || '',
  )
  const [rootCause, setRootCause] = useState(
    analysis?.possible_root_cause || '',
  )
  const [outcome, setOutcome] = useState('')
  const [lessonsText, setLessonsText] = useState(
    (analysis?.lessons_learned || []).join('\n'),
  )
  const [confirmed, setConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (!result) return null

  if (resolutionResult?.retained) {
    return (
      <section className="rounded-xl border border-green-200 bg-green-50/60 p-5 shadow-2xs">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-[#16A34A]">
                Verified Resolution Recorded in Hindsight Memory
              </h3>
              <StatusBadge label="Retained" variant="healthy" dot />
            </div>
            <p className="mt-1 text-xs text-[#334155]">
              {resolutionResult.message}
            </p>
            <div className="mt-3 flex flex-wrap gap-4 font-mono text-[11px] text-[#64748B]">
              <span>Incident ID: {resolutionResult.incident_id}</span>
              {resolutionResult.bank_id && (
                <span>Bank: {resolutionResult.bank_id}</span>
              )}
              {typeof resolutionResult.items_count === 'number' && (
                <span>Items Stored: {resolutionResult.items_count}</span>
              )}
            </div>
          </div>
        </div>
      </section>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    if (!confirmed) {
      setError('Please confirm that the resolution and outcome are verified.')
      return
    }
    if (!actualResolution.trim() || !outcome.trim()) {
      setError('Actual resolution and outcome are both required.')
      return
    }

    setSubmitting(true)
    try {
      const lessonsList = lessonsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

      const response = await resolveIncident({
        incident_id: result.incident_id,
        incident_title: analysis?.incident_title || null,
        root_cause: rootCause.trim() || null,
        actual_resolution: actualResolution.trim(),
        outcome: outcome.trim(),
        lessons_learned: lessonsList,
      })
      notify({
        type: 'success',
        title: 'Resolution Saved',
        message: 'Verified incident retained in Hindsight Cloud memory.',
      })
      onResolved?.(response, {
        actual_resolution: actualResolution.trim(),
        root_cause: rootCause.trim(),
        outcome: outcome.trim(),
        lessons_learned: lessonsList,
      })
    } catch (err) {
      const msg = err.message || 'Failed to save verified resolution.'
      setError(msg)
      notify({
        type: 'error',
        title: 'Retention Failed',
        message: msg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-label="Resolution Approval"
      className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-green-200 bg-green-50 text-[#16A34A]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">
              Human-in-the-Loop Resolution Approval
            </h3>
            <p className="text-xs text-[#64748B]">
              Verify the root cause, actual fix, and outcome before persisting to Hindsight Cloud
            </p>
          </div>
        </div>
        <StatusBadge label="Approval Required" variant="Investigating" />
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="verified-root-cause"
            className="block text-xs font-medium text-[#334155]"
          >
            Verified Root Cause
          </label>
          <input
            id="verified-root-cause"
            type="text"
            value={rootCause}
            onChange={(e) => setRootCause(e.target.value)}
            placeholder="e.g., PostgreSQL QueuePool exhausted under peak traffic"
            className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="actual-resolution"
              className="block text-xs font-medium text-[#334155]"
            >
              Actual Resolution Applied <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="actual-resolution"
              rows={3}
              required
              value={actualResolution}
              onChange={(e) => setActualResolution(e.target.value)}
              placeholder="Describe the exact remediation applied by the engineer..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="verified-outcome"
              className="block text-xs font-medium text-[#334155]"
            >
              Observed Outcome <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="verified-outcome"
              rows={3}
              required
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="e.g., HTTP 504 errors stopped and p99 latency returned to 45ms."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="lessons-learned"
            className="block text-xs font-medium text-[#334155]"
          >
            Lessons Learned (one per line)
          </label>
          <textarea
            id="lessons-learned"
            rows={2}
            value={lessonsText}
            onChange={(e) => setLessonsText(e.target.value)}
            placeholder="Add actionable preventive measures for future incidents..."
            className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#334155]">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-blue-500/30"
          />
          <span>
            I confirm this resolution and outcome were verified by an engineer and
            should be retained in Hindsight Cloud memory.
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !confirmed}
            className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving to Hindsight...
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                Approve &amp; Save to Hindsight Memory
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  )
}
