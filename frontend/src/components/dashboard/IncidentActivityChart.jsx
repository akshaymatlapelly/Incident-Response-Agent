import { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import StatusBadge from '../common/StatusBadge'

const DEMO_SERIES = {
  '24h': [
    { label: '00:00', incidents: 1, resolved: 1 },
    { label: '04:00', incidents: 0, resolved: 0 },
    { label: '08:00', incidents: 2, resolved: 2 },
    { label: '12:00', incidents: 4, resolved: 3 },
    { label: '16:00', incidents: 3, resolved: 3 },
    { label: '20:00', incidents: 2, resolved: 2 },
  ],
  '7d': [
    { label: 'Mon', incidents: 3, resolved: 3 },
    { label: 'Tue', incidents: 5, resolved: 4 },
    { label: 'Wed', incidents: 2, resolved: 2 },
    { label: 'Thu', incidents: 6, resolved: 5 },
    { label: 'Fri', incidents: 4, resolved: 4 },
    { label: 'Sat', incidents: 1, resolved: 1 },
    { label: 'Sun', incidents: 2, resolved: 2 },
  ],
  '30d': [
    { label: 'Wk 1', incidents: 11, resolved: 10 },
    { label: 'Wk 2', incidents: 15, resolved: 14 },
    { label: 'Wk 3', incidents: 9, resolved: 9 },
    { label: 'Wk 4', incidents: 14, resolved: 13 },
  ],
}

export default function IncidentActivityChart() {
  const [period, setPeriod] = useState('7d')
  const data = DEMO_SERIES[period]

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#111827]">
              Incident Activity
            </h3>
            <StatusBadge label="Demo Data" variant="Demo" />
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Detected vs. resolved incident volume over time
          </p>
        </div>

        <div
          className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs"
          role="group"
          aria-label="Time period selector"
        >
          {['24h', '7d', '30d'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPeriod(item)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                period === item
                  ? 'bg-white text-[#2563EB] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="incidentGradLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="resolvedGradLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#16A34A" stopOpacity={0.16} />
                <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#E2E8F0"
              vertical={false}
            />
            <XAxis
              dataKey="label"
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
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#111827',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              }}
            />
            <Area
              type="monotone"
              dataKey="incidents"
              name="Detected"
              stroke="#2563EB"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#incidentGradLight)"
            />
            <Area
              type="monotone"
              dataKey="resolved"
              name="Resolved"
              stroke="#16A34A"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#resolvedGradLight)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
