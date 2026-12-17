import { Inbox } from 'lucide-react'

export default function EmptyState({
  title = 'No records available',
  description = 'Data will appear here once available.',
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] shadow-xs">
        <Inbox className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-semibold text-[#111827]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-[#64748B]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
