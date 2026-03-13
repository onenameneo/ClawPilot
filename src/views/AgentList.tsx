import { useTranslation } from 'react-i18next'
import { useAgents } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { Link } from 'react-router-dom'
import { Bot, Activity } from 'lucide-react'
import { AgentAvatar } from '../components/AgentAvatar'

export function AgentList() {
  const { t } = useTranslation()
  const { data: agents = [], isLoading, error } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">{t('agentList.loadingAgents')}</div>
  if (error) return <div className="page-wrap text-rose-500 text-sm">{t('agentList.loadFailed', { message: error.message })}</div>

  return (
    <div className="page-wrap">
      <div>
        <h1 className="page-title">{t('agentList.title')}</h1>
        <p className="page-subtitle mt-1">{t('agentList.subtitle')}</p>
      </div>
      {agents.length === 0 ? (
        <div className="panel-card flex flex-col items-center justify-center py-16 text-slate-500">
          <Bot className="w-10 h-10 mb-3" />
          <p className="text-sm">{t('agentList.noAgents')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map(agent => {
            const runs = agentRuns.filter(r => r.agentId === agent.id)
            const isBusy = runs.some(r => r.status === 'running')
            const recentCount = runs.length

            return (
              <Link
                key={agent.id}
                to={`/agents/${agent.id}`}
                className="group metric-card"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative">
                    <AgentAvatar
                      name={agent.name}
                      avatarUrl={agent.avatarUrl}
                      sizeClassName="w-10 h-10"
                      iconClassName="w-5 h-5"
                      className="rounded-xl bg-red-50 text-slate-600"
                    />
                    {isBusy && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-400 ring-2 ring-white animate-pulse" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold font-heading text-slate-900 group-hover:text-slate-700 transition-colors truncate">{agent.name}</div>
                    <div className="text-[11px] text-slate-500">@{agent.id}</div>
                  </div>
                  {isBusy && (
                    <span className="text-[10px] font-medium text-red-600 bg-red-100 px-2 py-0.5 rounded-full shrink-0">{t('common.active')}</span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-[11px] text-slate-500 mb-3">
                  {recentCount > 0 && (
                    <span className="flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      {t(recentCount === 1 ? 'dashboard.recentRun' : 'dashboard.recentRuns', { count: recentCount })}
                    </span>
                  )}
                </div>

                <div className="flex gap-1.5">
                  {agent.hasSOUL && <span className="soft-chip bg-red-50 text-red-700">SOUL</span>}
                  {agent.hasMemory && <span className="soft-chip bg-slate-100 text-slate-600">Memory</span>}
                  {agent.hasSkills && <span className="soft-chip bg-emerald-100 text-emerald-700">Skills</span>}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
