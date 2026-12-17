import {
  ArrowUpRight,
  CheckCircle2,
  FileTerminal,
  HelpCircle,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../common/StatusBadge'

export default function AnalysisResults({
  result,
  showInvestigationLink = true,
}) {
  if (!result || !result.analysis) return null

  const { incident_id, analysis, requires_human_approval, retained_to_memory } =
    result

  return (
    <div className="space-y-4">
      {/* Header summary card */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]">
                {incident_id}
              </span>
              <StatusBadge label={analysis.severity} dot />
              <StatusBadge
                label={`Confidence: ${analysis.confidence_level}`}
                variant={
                  analysis.confidence_level === 'High'
                    ? 'healthy'
                    : analysis.confidence_level === 'Medium'
                      ? 'Medium'
                      : 'Low'
                }
              />
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                {analysis.error_category}
              </span>
            </div>
            <h3 className="mt-3 text-base font-semibold text-[#111827] sm:text-lg">
              {analysis.incident_title}
            </h3>
          </div>

          {showInvestigationLink && (
            <Link
              to="/investigation"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-100/70 transition-colors"
            >
              Open Investigation
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* Probable root cause */}
        <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
            Probable Root Cause (AI Assessment)
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#111827] sm:text-sm">
            {analysis.possible_root_cause}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <span>
            {requires_human_approval
              ? 'Human-in-the-loop required: AI suggestions are not auto-executed or auto-saved.'
              : 'Approved'}
          </span>
          <span className="font-mono font-medium">
            Memory Saved: {retained_to_memory ? 'Yes' : 'Pending Approval'}
          </span>
        </div>
      </div>

      {/* Confirmed Facts vs AI Hypotheses */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-green-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
            <CheckCircle2 className="h-4 w-4" />
            Confirmed Facts
          </div>
          {analysis.confirmed_facts?.length ? (
            <ul className="mt-3 space-y-2 text-xs text-[#334155]">
              {analysis.confirmed_facts.map((fact, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                >
                  {fact}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#64748B]">
              No directly confirmed facts extracted.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D97706]">
            <HelpCircle className="h-4 w-4" />
            AI Hypotheses
          </div>
          {analysis.hypotheses?.length ? (
            <ul className="mt-3 space-y-2 text-xs text-[#334155]">
              {analysis.hypotheses.map((hyp, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                >
                  {hyp}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#64748B]">
              No additional hypotheses listed.
            </p>
          )}
        </div>
      </div>

      {/* Error Signals & Recommended Actions */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#475569]">
            <FileTerminal className="h-4 w-4 text-[#2563EB]" />
            Detected Error Signals
          </div>
          {analysis.supporting_evidence?.length ? (
            <ul className="mt-2.5 space-y-1.5">
              {analysis.supporting_evidence.map((line, idx) => (
                <li
                  key={idx}
                  className="overflow-x-auto rounded-lg border border-red-200/80 bg-red-50/70 px-3 py-2 font-mono text-[11px] text-[#DC2626]"
                >
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[#64748B]">
              No log evidence lines returned.
            </p>
          )}
        </div>

        <div className="border-t border-[#E2E8F0] pt-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#475569]">
            <Wrench className="h-4 w-4 text-[#0284C7]" />
            Recommended Actions
          </div>
          {analysis.recommended_troubleshooting_steps?.length ? (
            <ol className="mt-2.5 space-y-1.5 text-xs text-[#334155]">
              {analysis.recommended_troubleshooting_steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-50 font-mono text-[10px] font-semibold text-[#2563EB]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          ) : null}

          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/60 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
              Suggested Resolution (Unverified AI Proposal)
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#111827]">
              {analysis.suggested_resolution}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
