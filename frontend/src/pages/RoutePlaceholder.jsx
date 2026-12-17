import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/common/StatusBadge'

export default function RoutePlaceholder({
  title,
  description,
  phaseNote = 'Scheduled for upcoming phase',
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-8">
      <StatusBadge label={phaseNote} variant="Investigating" dot />
      <h2 className="mt-4 text-xl font-semibold text-slate-100">{title}</h2>
      <p className="mt-2 max-w-xl text-sm text-slate-400">{description}</p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>
    </div>
  )
}
