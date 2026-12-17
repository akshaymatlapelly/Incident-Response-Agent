import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Cpu,
  History,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const ACTIONS = [
  {
    title: 'Analyze New Incident',
    description: 'Submit logs for Groq AI root-cause analysis with memory recall.',
    to: '/analyzer',
    icon: Cpu,
  },
  {
    title: 'Explore Historical Memory',
    description: 'Inspect persistent Hindsight semantic memory banks.',
    to: '/memory',
    icon: BrainCircuit,
  },
  {
    title: 'Review Previous Incidents',
    description: 'Browse resolved incidents and verified postmortems.',
    to: '/history',
    icon: History,
  },
  {
    title: 'View System Health',
    description: 'Monitor FastAPI, Groq AI, and Hindsight Cloud status.',
    to: '/health',
    icon: Activity,
  },
]

export default function QuickActions() {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-[#111827]">
        Quick Actions
      </h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ACTIONS.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs transition-all hover:border-blue-300 hover:shadow-sm"
            >
              <div>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200/70 bg-blue-50 text-[#2563EB]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-sm font-semibold text-[#111827]">
                  {item.title}
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {item.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] group-hover:text-[#1D4ED8]">
                Open
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
