export default function LoadingState({ rows = 3, label = 'Loading telemetry...' }) {
  return (
    <div className="space-y-3 py-4" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-10 w-full animate-pulse rounded-lg bg-slate-100"
        />
      ))}
      <p className="text-xs text-[#64748B]">{label}</p>
    </div>
  )
}
