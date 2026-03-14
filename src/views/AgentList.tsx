import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAgents, useCreateAgent, useDeleteAgent } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { Link } from 'react-router-dom'
import { Bot, Activity, Plus, Trash2, Loader2 } from 'lucide-react'
import { AgentAvatar } from '../components/AgentAvatar'

export function AgentList() {
  const { t } = useTranslation()
  const { data: agents = [], isLoading, error } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const createAgent = useCreateAgent()
  const deleteAgent = useDeleteAgent()
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({ name: '', emoji: '', model: '' })
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">{t('agentList.loadingAgents')}</div>
  if (error) return <div className="page-wrap text-rose-500 text-sm">{t('agentList.loadFailed', { message: error.message })}</div>

  return (
    <div className="page-wrap">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">{t('agentList.title')}</h1>
          <p className="page-subtitle mt-1">{t('agentList.subtitle')}</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="soft-btn bg-red-600 text-white hover:bg-red-700 px-4 py-2 text-xs font-medium rounded-lg flex items-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('agents.create')}
        </button>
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
                className="group metric-card relative"
              >
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteTarget({ id: agent.id, name: agent.name }) }}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-all"
                  title={t('agents.delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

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

      {showCreate && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="panel-card p-6 max-w-md w-full mx-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('agents.createTitle')}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('agents.name')} *</label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-200"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('agents.emoji')}</label>
                <input
                  type="text"
                  value={createForm.emoji}
                  onChange={e => setCreateForm(f => ({ ...f, emoji: e.target.value }))}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="🤖"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('agents.model')}</label>
                <input
                  type="text"
                  value={createForm.model}
                  onChange={e => setCreateForm(f => ({ ...f, model: e.target.value }))}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="claude-sonnet-4-5-20250514"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => { setShowCreate(false); setCreateForm({ name: '', emoji: '', model: '' }) }}
                className="soft-btn px-4 py-2 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={() => {
                  createAgent.mutate(
                    { name: createForm.name.trim(), emoji: createForm.emoji.trim() || undefined, model: createForm.model.trim() || undefined },
                    { onSuccess: () => { setShowCreate(false); setCreateForm({ name: '', emoji: '', model: '' }) } }
                  )
                }}
                disabled={!createForm.name.trim() || createAgent.isPending}
                className="soft-btn bg-red-600 text-white hover:bg-red-700 px-4 py-2 text-xs font-medium rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                {createAgent.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('agents.create')}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="panel-card p-6 max-w-md w-full mx-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">{t('agents.delete')}</h3>
            <p className="text-xs text-slate-600 mb-4">{t('agents.deleteConfirm', { name: deleteTarget.name })}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="soft-btn px-4 py-2 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={() => { deleteAgent.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) }) }}
                disabled={deleteAgent.isPending}
                className="soft-btn bg-rose-600 text-white hover:bg-rose-700 px-4 py-2 text-xs font-medium rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                {deleteAgent.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('agents.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
