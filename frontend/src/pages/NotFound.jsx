import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center shadow-2xs">
      <div className="font-mono text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
        404
      </div>
      <h2 className="mt-2 text-xl font-semibold text-[#111827]">
        Route Not Found
      </h2>
      <p className="mt-1 text-sm text-[#64748B]">
        The requested operations view does not exist.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Return to Overview
      </Link>
    </div>
  )
}
