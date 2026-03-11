import { NavLink } from 'react-router-dom'
import { useAgents } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { LayoutDashboard, Bot, Radio, BarChart3, Settings, ChevronRight, Zap } from 'lucide-react'
import { AgentAvatar } from './AgentAvatar'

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
        `group flex items-center gap-2.5 px-3 py-2.5 text-[13px] rounded-xl cursor-pointer transition-all duration-200 ${
          isActive
            ? 'bg-red-600 text-white shadow-lg shadow-red-300/30 font-semibold'
            : 'text-slate-800/65 hover:text-slate-800 hover:bg-white/55'
        }`
      }
    >
      <Icon className="w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.75} />
      {label}
    </NavLink>
  )
}

export function Sidebar() {
  const { data: agents = [] } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  return (
    <nav className="flex-1 py-5 px-3.5 flex flex-col overflow-y-auto">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-2.5 mb-7">
        <div className="w-8 h-8 rounded-xl bg-linear-to-br from-red-600 to-red-500 flex items-center justify-center shadow-md shadow-red-300/30">
          <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
        </div>
        <span className="text-[15px] font-heading font-extrabold text-slate-900 tracking-tight">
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
          <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400 font-semibold px-3 mb-2">
            Agents
          </div>
          <div className="space-y-1">
            {agents.map(agent => {
              const isBusy = agentRuns.some(r => r.agentId === agent.id && r.status === 'running')
              return (
                <NavLink
                  key={agent.id}
                  to={`/agents/${agent.id}`}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 text-[13px] rounded-xl cursor-pointer transition-all duration-200 ${
                      isActive
                        ? 'bg-red-600 text-white shadow-lg shadow-red-300/30 font-semibold'
                        : 'text-slate-800/65 hover:text-slate-800 hover:bg-white/55'
                    }`
                  }
                >
                  <div className="relative">
                    <AgentAvatar
                      name={agent.name}
                      avatarUrl={agent.avatarUrl}
                      sizeClassName="w-5 h-5"
                      iconClassName="w-3 h-3"
                      className="rounded-lg bg-red-50 text-slate-600"
                    />
                    {isBusy && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-400 ring-2 ring-white/90 animate-pulse" />
                    )}
                  </div>
                  <span className="truncate flex-1">{agent.name}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-current/45 shrink-0" />
                </NavLink>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom links */}
      <div className="mt-auto pt-4 border-t border-slate-200/70 space-y-0.5">
        {bottomLinks.map(link => (
          <NavItem key={link.to} {...link} />
        ))}
      </div>
    </nav>
  )
}
