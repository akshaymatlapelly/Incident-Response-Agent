import { AlertTriangle, BrainCircuit, Database, Lightbulb, Sparkles } from 'lucide-react'
import EmptyState from '../common/EmptyState'
import StatusBadge from '../common/StatusBadge'

function parseMemoryFields(text = '') {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const fields = {}
  for (const line of lines) {
    const idx = line.indexOf(':')
    if (idx > 0 && idx < 28) {
      const key = line.slice(0, idx).trim().toLowerCase()
      const val = line.slice(idx + 1).trim()
      fields[key] = val
    }
  }
  return {
    title: fields.incident || fields['incident id'] || null,
    rootCause: fields['verified root cause'] || fields['root cause'] || null,
    resolution: fields.resolution || null,
    outcome: fields.outcome || null,
    lessons: fields['lessons learned'] || null,
  }
}

export default function HistoricalMemoryPanel({
  memoryStatus,
  recalledCount = 0,
  recalledMemories = [],
  memoryWarning = null,
  relatedHistoricalIncidents = [],
  lessonsLearned = [],
}) {
  const isAvailable = memoryStatus === 'ok'

  return (
    <section
      aria-label="Hindsight Historical Memory"
      className="rounded-xl border border-blue-200/80 bg-white p-5 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-[#2563EB]">
            <BrainCircuit className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#111827]">
                Hindsight Persistent Memory Recall
              </h3>
              <StatusBadge
                label={isAvailable ? `${recalledCount} Recalled` : 'Memory Unavailable'}
                variant={isAvailable ? 'healthy' : 'offline'}
                dot
              />
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Semantic recall from Hindsight Cloud memory bank before LLM analysis
            </p>
          </div>
        </div>
      </div>

      {memoryWarning && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-[#D97706]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{memoryWarning}</span>
        </div>
      )}

      <div className="mt-4 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
          <Database className="h-3.5 w-3.5" />
          Recalled Historical Records (Hindsight Cloud)
        </div>

        {recalledMemories.length === 0 ? (
          <EmptyState
            title="No matching historical memories found"
            description="Hindsight returned 0 prior records for this incident signature. Once resolved and approved, this incident will seed future recalls."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recalledMemories.map((mem) => {
              const parsed = parseMemoryFields(mem.text)
              const hasStructured =
                parsed.rootCause || parsed.resolution || parsed.outcome

              return (
                <div
                  key={mem.id}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition-colors hover:border-blue-300"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-medium text-[#2563EB]">
                      ID: {String(mem.id).slice(0, 12)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {mem.type && (
                        <StatusBadge label={mem.type} variant="Medium" />
                      )}
                      {mem.context && (
                        <span className="max-w-[140px] truncate rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
                          {mem.context}
                        </span>
                      )}
                    </div>
                  </div>

                  {hasStructured ? (
                    <div className="mt-2.5 space-y-1.5 text-xs">
                      {parsed.title && (
                        <div className="font-semibold text-[#111827]">
                          {parsed.title}
                        </div>
                      )}
                      {parsed.rootCause && (
                        <p className="text-[#334155]">
                          <span className="font-medium text-[#64748B]">Root cause: </span>
                          {parsed.rootCause}
                        </p>
                      )}
                      {parsed.resolution && (
                        <p className="text-[#16A34A]">
                          <span className="font-medium text-[#64748B]">Resolution: </span>
                          {parsed.resolution}
                        </p>
                      )}
                      {parsed.outcome && (
                        <p className="text-[#334155]">
                          <span className="font-medium text-[#64748B]">Outcome: </span>
                          {parsed.outcome}
                        </p>
                      )}
                      {parsed.lessons && (
                        <p className="text-[#0284C7]">
                          <span className="font-medium text-[#64748B]">Lessons: </span>
                          {parsed.lessons}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2.5 text-xs leading-relaxed text-[#334155]">
                      {mem.text}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {(relatedHistoricalIncidents.length > 0 || lessonsLearned.length > 0) && (
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-4 md:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
              AI-Linked Historical Context
            </div>
            {relatedHistoricalIncidents.length === 0 ? (
              <p className="text-xs text-[#64748B]">None linked by AI.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#334155]">
                {relatedHistoricalIncidents.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" />
              Lessons Learned
            </div>
            {lessonsLearned.length === 0 ? (
              <p className="text-xs text-[#64748B]">No lessons extracted.</p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[#334155]">
                {lessonsLearned.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97706]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
