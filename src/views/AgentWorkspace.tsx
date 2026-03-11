import { NavLink, Outlet, useParams } from 'react-router-dom'
import { useAgentDetail } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { Bot, MessageSquare, Activity, Settings } from 'lucide-react'

const tabs = [
  { path: '', label: 'Chat', icon: MessageSquare, end: true },
  { path: 'activity', label: 'Activity', icon: Activity },
  { path: 'settings', label: 'Settings', icon: Settings },
]

export function AgentWorkspace() {
  const { agentId } = useParams()
  const { data: agent } = useAgentDetail(agentId)
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const isBusy = agentRuns.some(r => r.status === 'running')

  return (
    <div className="flex flex-col h-full">
      {/* Agent header + tabs */}
      <div className="border-b border-gray-200/60 bg-white px-6 pt-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="relative">
            <div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center">
              <Bot className="w-4.5 h-4.5 text-red-500" strokeWidth={1.8} />
            </div>
            {isBusy && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white animate-pulse" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-bold font-heading text-gray-900">{agent?.name ?? agentId}</h1>
            <p className="text-xs text-gray-400">@{agentId}</p>
          </div>
          {isBusy && (
            <span className="ml-auto text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              Active
            </span>
          )}
        </div>
        <div className="flex gap-1 -mb-px">
          {tabs.map(tab => (
            <NavLink
              key={tab.path}
              to={tab.path}
              end={tab.end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-red-500 text-red-600 font-semibold'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`
              }
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </NavLink>
          ))}
        </div>
      </div>
      {/* Tab content */}
      <div className="flex-1 overflow-auto">
        <Outlet />
      </div>
    </div>
  )
}
