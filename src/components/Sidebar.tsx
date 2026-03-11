import { NavLink } from 'react-router-dom'
import { useAgents } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { LayoutDashboard, Bot, Radio, BarChart3, Settings, ChevronRight, Zap } from 'lucide-react'

const globalLinks = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/agents', label: 'All Agents', icon: Bot },
]

const bottomLinks = [
  { to: '/channels', label: 'Channels', icon: Radio },
  { to: '/usage', label: 'Usage', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function NavItem({ to, label, icon: Icon, end }: { to: string; label: string; icon: typeof Bot; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3 py-2 text-[13px] rounded-xl cursor-pointer transition-all duration-200 ${
          isActive
            ? 'bg-red-50 text-red-600 font-semibold'
            : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
        }`
      }
    >
      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
      {label}
    </NavLink>
  )
}

export function Sidebar() {
  const { data: agents = [] } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  return (
    <nav className="flex-1 py-5 px-3 flex flex-col overflow-y-auto">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-3 mb-8">
        <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center shadow-md shadow-red-600/20">
          <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
        </div>
        <span className="text-[15px] font-heading font-extrabold text-gray-900 tracking-tight">
          Claw Manager
        </span>
      </div>

      {/* Main nav */}
      <div className="space-y-0.5">
        {globalLinks.map(link => (
          <NavItem key={link.to} {...link} />
        ))}
      </div>

      {/* Agents */}
      {agents.length > 0 && (
        <div className="mt-7">
          <div className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold px-3 mb-2">
            Agents
          </div>
          <div className="space-y-0.5">
            {agents.map(agent => {
              const isBusy = agentRuns.some(r => r.agentId === agent.id && r.status === 'running')
              return (
                <NavLink
                  key={agent.id}
                  to={`/agents/${agent.id}`}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 text-[13px] rounded-xl cursor-pointer transition-all duration-200 ${
                      isActive
                        ? 'bg-red-50 text-red-600 font-semibold'
                        : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                    }`
                  }
                >
                  <div className="relative">
                    <div className="w-5 h-5 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                      <Bot className="w-3 h-3 text-red-500" strokeWidth={2} />
                    </div>
                    {isBusy && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-white animate-pulse" />
                    )}
                  </div>
                  <span className="truncate flex-1">{agent.name}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />
                </NavLink>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom links */}
      <div className="mt-auto pt-4 border-t border-gray-100 space-y-0.5">
        {bottomLinks.map(link => (
          <NavItem key={link.to} {...link} />
        ))}
      </div>
    </nav>
  )
}
