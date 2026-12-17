import { Cpu, Eraser, Loader2, Sparkles, Terminal } from 'lucide-react'
import { useState } from 'react'
import AnalysisResults from '../components/analyzer/AnalysisResults'
import HistoricalMemoryPanel from '../components/analyzer/HistoricalMemoryPanel'
import ResolutionApproval from '../components/analyzer/ResolutionApproval'
import EmptyState from '../components/common/EmptyState'
import LoadingState from '../components/common/LoadingState'
import StatusBadge from '../components/common/StatusBadge'
import { useToast } from '../components/common/ToastProvider'
import { SAMPLE_INCIDENTS } from '../data/sampleIncidents'
import { analyzeIncident } from '../services/api'

export default function Analyzer({
  activeInvestigation,
  onAnalysisComplete,
  onResolutionComplete,
  onClearInvestigation,
  onRefreshDashboard,
}) {
  const { notify } = useToast()
  const [selectedSampleId, setSelectedSampleId] = useState('')
  const [title, setTitle] = useState(activeInvestigation?.input?.title || '')
  const [description, setDescription] = useState(
    activeInvestigation?.input?.description || '',
  )
  const [severity, setSeverity] = useState(
    activeInvestigation?.input?.reportedSeverity || 'High',
  )
  const [recallBudget, setRecallBudget] = useState(
    activeInvestigation?.input?.recallBudget || 'mid',
  )
  const [logs, setLogs] = useState(activeInvestigation?.input?.logs || '')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleSelectSample = (sampleId) => {
    setSelectedSampleId(sampleId)
    const sample = SAMPLE_INCIDENTS.find((item) => item.id === sampleId)
    if (!sample) return
    setTitle(sample.title)
    setDescription(sample.description)
    setSeverity(sample.severity)
    setLogs(sample.logs)
    setError(null)
  }

  const handleReset = () => {
    setSelectedSampleId('')
    setTitle('')
    setDescription('')
    setSeverity('High')
    setRecallBudget('mid')
    setLogs('')
    setError(null)
    onClearInvestigation?.()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setError(null)

    const cleanTitle = title.trim()
    const cleanDescription = description.trim()
    const cleanLogs = logs.trim()

    if (!cleanTitle || !cleanDescription || !cleanLogs) {
      setError('Incident title, description, and logs are all required.')
      return
    }

    setSubmitting(true)
    try {
      const result = await analyzeIncident({
        title: cleanTitle,
        description: cleanDescription,
        logs: cleanLogs,
        recall_budget: recallBudget,
      })

      onAnalysisComplete?.({
        input: {
          title: cleanTitle,
          description: cleanDescription,
          reportedSeverity: severity,
          recallBudget,
          logs: cleanLogs,
          submittedAt: new Date().toISOString(),
        },
        result,
        resolutionResult: null,
        resolutionMeta: null,
      })
      notify({
        type: 'success',
        title: 'Analysis Complete',
        message: `Recalled ${result.recalled_count} Hindsight memories.`,
      })
    } catch (err) {
      const msg = err.message || 'Incident analysis failed.'
      setError(msg)
      notify({
        type: 'error',
        title: 'Analysis Failed',
        message: msg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const currentResult = activeInvestigation?.result || null
  const currentResolution = activeInvestigation?.resolutionResult || null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-[#111827]">
                AI Incident Analyzer
              </h2>
              <StatusBadge label="Groq + Hindsight" variant="Investigating" />
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Recalls similar historical incidents from Hindsight Cloud, then
              analyzes sanitized logs with Groq AI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sample-select" className="sr-only">
            Load sample incident
          </label>
          <select
            id="sample-select"
            value={selectedSampleId}
            onChange={(e) => handleSelectSample(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          >
            <option value="">Load sample incident...</option>
            {SAMPLE_INCIDENTS.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.label} ({sample.severity})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleReset}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#475569] hover:bg-slate-50 disabled:opacity-50"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Two-Column Workspace: LEFT Input, RIGHT Analysis Results */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN: Input Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs xl:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#334155]">
              <Terminal className="h-4 w-4 text-[#2563EB]" />
              Incident Input
            </div>
            <span className="text-[11px] text-[#64748B]">
              Secrets auto-redacted
            </span>
          </div>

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
              htmlFor="incident-title"
              className="block text-xs font-medium text-[#334155]"
            >
              Incident Title <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="incident-title"
              type="text"
              required
              maxLength={300}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Production API High Latency and 504 Timeouts"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="reported-severity"
                className="block text-xs font-medium text-[#334155]"
              >
                Reported Severity
              </label>
              <select
                id="reported-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="recall-budget"
                className="block text-xs font-medium text-[#334155]"
              >
                Recall Budget
              </label>
              <select
                id="recall-budget"
                value={recallBudget}
                onChange={(e) => setRecallBudget(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              >
                <option value="low">Low (Fast)</option>
                <option value="mid">Mid (Balanced)</option>
                <option value="high">High (Deep)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="incident-description"
              className="block text-xs font-medium text-[#334155]"
            >
              Incident Description <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="incident-description"
              rows={2}
              required
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe impact, affected endpoints, and recent deployments..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="incident-logs"
              className="block text-xs font-medium text-[#334155]"
            >
              Production Logs / Stack Traces{' '}
              <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="incident-logs"
              rows={9}
              required
              maxLength={50000}
              value={logs}
              onChange={(e) => setLogs(e.target.value)}
              placeholder="Paste raw service logs, error stack traces, or gateway timeouts..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs leading-relaxed text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Recalling Memory &amp; Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze Incident
              </>
            )}
          </button>
        </form>

        {/* RIGHT COLUMN: Analysis Status & Results */}
        <div className="xl:col-span-7">
          {submitting ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
              <LoadingState
                rows={6}
                label="Querying Hindsight Cloud memory and running Groq AI root-cause analysis..."
              />
            </div>
          ) : currentResult ? (
            <AnalysisResults result={currentResult} />
          ) : (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
              <EmptyState
                title="Ready for Incident Analysis"
                description="Select a sample incident or paste your production logs on the left, then click Analyze Incident to recall Hindsight memories and run Groq AI analysis."
              />
            </div>
          )}
        </div>
      </div>

      {/* BELOW: Hindsight Historical Memory Panel + Human Approval */}
      {currentResult && !submitting && (
        <div className="space-y-6">
          <HistoricalMemoryPanel
            memoryStatus={currentResult.memory_status}
            recalledCount={currentResult.recalled_count}
            recalledMemories={currentResult.recalled_memories}
            memoryWarning={currentResult.memory_warning}
            relatedHistoricalIncidents={
              currentResult.analysis?.related_historical_incidents || []
            }
            lessonsLearned={currentResult.analysis?.lessons_learned || []}
          />

          <ResolutionApproval
            key={currentResult.incident_id}
            result={currentResult}
            resolutionResult={currentResolution}
            onResolved={(res, meta) => {
              onResolutionComplete?.(res, meta)
              onRefreshDashboard?.()
            }}
          />
        </div>
      )}
    </div>
  )
}
