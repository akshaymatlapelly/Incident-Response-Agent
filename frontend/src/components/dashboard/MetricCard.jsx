import { motion } from 'framer-motion'
import StatusBadge from '../common/StatusBadge'

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  badgeLabel,
  badgeVariant,
  accentClass = 'text-[#2563EB] bg-blue-50 border-blue-200/80',
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      whileHover={{ y: -2 }}
      className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition-shadow hover:border-slate-300 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-lg border ${accentClass}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        {badgeLabel && (
          <StatusBadge label={badgeLabel} variant={badgeVariant || badgeLabel} />
        )}
      </div>

      <div className="mt-4">
        <div className="text-xs font-medium text-[#64748B]">{title}</div>
        <div className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#111827]">
          {value}
        </div>
        {subtitle && (
          <div className="mt-1.5 text-[11px] text-[#64748B]">{subtitle}</div>
        )}
      </div>
    </motion.div>
  )
}
