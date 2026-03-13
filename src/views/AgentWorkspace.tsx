import { NavLink, Outlet, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAgentDetail } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { MessageSquare, Activity, Settings } from 'lucide-react'
import { AgentAvatar } from '../components/AgentAvatar'

export function AgentWorkspace() {
  const { t } = useTranslation()
  const { agentId } = useParams()
  const { data: agent } = useAgentDetail(agentId)
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const isBusy = agentRuns.some(r => r.status === 'running')

  const tabs = [
    { path: '', label: t('agentWorkspace.chat'), icon: MessageSquare, end: true },
    { path: 'activity', label: t('agentWorkspace.activity'), icon: Activity },
    { path: 'settings', label: t('agentWorkspace.settings'), icon: Settings },
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-slate-200/70 bg-white/35 px-5 md:px-6 pt-4 md:pt-5 backdrop-blur-xs">
        <div className="flex items-center gap-3 mb-3">
          <div className="relative">
            <AgentAvatar
              name={agent?.name ?? agentId}
              avatarUrl={agent?.avatarUrl}
              sizeClassName="w-9 h-9"
              iconClassName="w-4.5 h-4.5"
              className="rounded-xl bg-red-50 text-slate-600"
            />
            {isBusy && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-400 ring-2 ring-white animate-pulse" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-bold font-heading text-slate-900">{agent?.name ?? agentId}</h1>
            <p className="text-xs text-slate-500">@{agentId}</p>
          </div>
          {isBusy && (
            <span className="ml-auto text-[11px] font-medium text-red-600 bg-red-100 px-2.5 py-1 rounded-full">
              {t('common.active')}
            </span>
          )}
        </div>
        <div className="flex gap-1.5 -mb-px">
          {tabs.map(tab => (
            <NavLink
              key={tab.path}
              to={tab.path}
              end={tab.end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-t-xl border-b-2 transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'border-red-500 text-slate-700 bg-white/70 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-white/45'
                }`
              }
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </NavLink>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        <Outlet />
      </div>
    </div>
  )
}
