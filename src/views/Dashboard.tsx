import { useTranslation } from 'react-i18next'
import { useAgents } from '../hooks/useAgents'
import { useChannels } from '../hooks/useChannels'
import { useUsage } from '../hooks/useUsage'
import { useGatewayStore } from '../store'
import { Link } from 'react-router-dom'
import { Bot, Radio, DollarSign, Wifi, WifiOff, Activity, MessageSquare } from 'lucide-react'
import { AgentAvatar } from '../components/AgentAvatar'

export function Dashboard() {
  const { t } = useTranslation()
  const connectionStatus = useGatewayStore(s => s.connectionStatus)
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const { data: agents = [] } = useAgents()
  const { data: channels = [] } = useChannels()
  const { data: usage } = useUsage()

  const connectedChannels = channels.filter(c => c.status === 'connected').length

  return (
    <div className="page-wrap">
      <section className="panel-card p-6 md:p-7 lg:p-8 overflow-hidden relative">
        <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-red-100/40 blur-3xl" />
        <div className="absolute -left-10 -bottom-12 h-40 w-40 rounded-full bg-slate-200/35 blur-3xl" />
        <div className="relative">
          <h1 className="page-title">{t('dashboard.title')}</h1>
          <p className="page-subtitle mt-1.5 max-w-2xl">
            {t('dashboard.subtitle')}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="metric-card">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            {connectionStatus === 'connected' ? <Wifi className="w-3.5 h-3.5 text-emerald-600" /> : <WifiOff className="w-3.5 h-3.5 text-rose-500" />}
            {t('dashboard.gateway')}
          </div>
          <div className={`text-2xl font-bold capitalize ${connectionStatus === 'connected' ? 'text-emerald-600' : 'text-rose-500'}`}>
            {t('connection.' + connectionStatus)}
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Bot className="w-3.5 h-3.5" />
            {t('dashboard.agents')}
          </div>
          <div className="text-2xl font-bold text-slate-900">{agents.length}</div>
        </div>

        <div className="metric-card">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Radio className="w-3.5 h-3.5" />
            {t('dashboard.channels')}
          </div>
          <div className="text-2xl font-bold text-slate-900">{connectedChannels}<span className="text-base text-slate-400">/{channels.length}</span></div>
        </div>

        <div className="metric-card">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <DollarSign className="w-3.5 h-3.5" />
            {t('dashboard.cost')}
          </div>
          <div className="text-2xl font-bold text-red-600">${(usage?.totalCostUsd ?? 0).toFixed(2)}</div>
        </div>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-[0.2em] mb-3">{t('dashboard.activeAgents')}</h2>
        {agents.length === 0 ? (
          <div className="panel-card flex flex-col items-center justify-center py-16 text-slate-500">
            <Bot className="w-10 h-10 mb-3" />
            <p className="text-sm">{t('dashboard.noAgents')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map(agent => {
              const runs = agentRuns.filter(r => r.agentId === agent.id)
              const isBusy = runs.some(r => r.status === 'running')
              const lastRun = runs[0]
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

                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    {recentCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Activity className="w-3 h-3" />
                        {t(recentCount === 1 ? 'dashboard.recentRun' : 'dashboard.recentRuns', { count: recentCount })}
                      </span>
                    )}
                    {lastRun && (
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {lastRun.status}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-1.5 mt-3">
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
    </div>
  )
}
