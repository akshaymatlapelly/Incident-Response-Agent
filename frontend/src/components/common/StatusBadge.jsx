const VARIANT_STYLES = {
  Critical: 'bg-red-50 text-[#DC2626] border-red-200',
  High: 'bg-amber-50 text-[#D97706] border-amber-200',
  Medium: 'bg-sky-50 text-[#0284C7] border-sky-200',
  Low: 'bg-slate-100 text-[#64748B] border-slate-200',
  healthy: 'bg-green-50 text-[#16A34A] border-green-200',
  Resolved: 'bg-green-50 text-[#16A34A] border-green-200',
  degraded: 'bg-amber-50 text-[#D97706] border-amber-200',
  Investigating: 'bg-blue-50 text-[#2563EB] border-blue-200',
  offline: 'bg-red-50 text-[#DC2626] border-red-200',
  Demo: 'bg-slate-100 text-[#475569] border-slate-200',
}

export default function StatusBadge({ label, variant, dot = false }) {
  const style =
    VARIANT_STYLES[variant || label] ||
    'bg-slate-100 text-[#475569] border-[#E2E8F0]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${style}`}
    >
      {dot && (
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      )}
      {label}
    </span>
  )
}
