import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import StatusBadge from '../common/StatusBadge'

const DEMO_SEVERITY_DATA = [
  { name: 'Critical', count: 2, color: '#DC2626' },
  { name: 'High', count: 5, color: '#D97706' },
  { name: 'Medium', count: 8, color: '#0284C7' },
  { name: 'Low', count: 4, color: '#64748B' },
]

export default function SeverityChart() {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#111827]">
            Severity Distribution
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Incident breakdown across severity tiers
          </p>
        </div>
        <StatusBadge label="Demo Data" variant="Demo" />
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={DEMO_SEVERITY_DATA}
            margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#E2E8F0"
              vertical={false}
            />
            <XAxis
              dataKey="name"
              tick={{ fill: '#64748B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#111827',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '12px', color: '#64748B' }}
              formatter={() => 'Incidents (Demo)'}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
              {DEMO_SEVERITY_DATA.map((entry) => (
                <Cell key={entry.name} fill={entry.color} fillOpacity={0.9} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
