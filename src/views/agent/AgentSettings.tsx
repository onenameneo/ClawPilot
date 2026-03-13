import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useAgentDetail, useAgentSkills, useAgentMemory, useWorkspaceFile } from '../../hooks/useAgents'
import { useCron } from '../../hooks/useCron'
import { useCronRuns } from '../../hooks/useCronRuns'
import { FileText, Puzzle, Brain, User, Clock, Settings, LayoutDashboard, Pencil, Save, Ban, History } from 'lucide-react'
import { api } from '../../lib/api'
import { AgentAvatar } from '../../components/AgentAvatar'
import { useGatewayStore } from '../../store'
import type { AgentDetail } from '../../types/openclaw'

function FilePreview({ content, placeholder = 'Not found' }: { content?: string | null; placeholder?: string }) {
  if (!content) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300/70 bg-slate-50/70 px-3 py-2.5">
        <p className="text-xs text-slate-500 italic">{placeholder}</p>
      </div>
    )
  }
  return (
    <pre className="text-xs text-slate-800/80 whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed rounded-xl border border-slate-200/70 bg-white/65 p-3.5">
      {content}
    </pre>
  )
}

type SettingsTab = 'overview' | 'persona' | 'skills' | 'memory' | 'cron' | 'config'

const settingsTabDefs: Array<{ id: SettingsTab; labelKey: string; descKey: string; icon: typeof FileText }> = [
  { id: 'overview', labelKey: 'agentSettings.overview', descKey: 'agentSettings.overviewDesc', icon: LayoutDashboard },
  { id: 'persona', labelKey: 'agentSettings.persona', descKey: 'agentSettings.personaDesc', icon: User },
  { id: 'skills', labelKey: 'agentSettings.skills', descKey: 'agentSettings.skillsDesc', icon: Puzzle },
  { id: 'memory', labelKey: 'agentSettings.memory', descKey: 'agentSettings.memoryDesc', icon: Brain },
  { id: 'cron', labelKey: 'agentSettings.cron', descKey: 'agentSettings.cronDesc', icon: Clock },
  { id: 'config', labelKey: 'agentSettings.config', descKey: 'agentSettings.configDesc', icon: Settings },
]

function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value == null) return '-'
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function formatDateTime(value: string | undefined, t: TFunction, locale: string): string {
  if (!value) return t('common.notProvided')
  const numeric = Number(value)
  const d = Number.isFinite(numeric) && value.trim() !== ''
    ? new Date(Math.abs(numeric) < 10_000_000_000 ? numeric * 1000 : numeric)
    : new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', { hour12: false })
}

function formatRelative(value: string | undefined, t: TFunction): string {
  if (!value) return t('common.unknown')
  const numeric = Number(value)
  const d = Number.isFinite(numeric) && value.trim() !== ''
    ? new Date(Math.abs(numeric) < 10_000_000_000 ? numeric * 1000 : numeric)
    : new Date(value)
  if (Number.isNaN(d.getTime())) return t('common.unknown')
  const diffMs = d.getTime() - Date.now()
  const absMs = Math.abs(diffMs)
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (absMs < minute) return diffMs >= 0 ? t('time.lessThanMinuteLater') : t('time.lessThanMinuteAgo')
  if (absMs < hour) {
    const m = Math.round(absMs / minute)
    return diffMs >= 0 ? t('time.minutesLater', { count: m }) : t('time.minutesAgo', { count: m })
  }
  if (absMs < day) {
    const h = Math.round(absMs / hour)
    return diffMs >= 0 ? t('time.hoursLater', { count: h }) : t('time.hoursAgo', { count: h })
  }
  const dd = Math.round(absMs / day)
  return diffMs >= 0 ? t('time.daysLater', { count: dd }) : t('time.daysAgo', { count: dd })
}

function translateWeekday(raw: string, t: TFunction): string {
  const wk = (v: string) => t(`weekday.${v}`, { defaultValue: v })
  if (raw === '*') return t('weekday.everyday')
  if (raw.includes(',')) return raw.split(',').map(v => wk(v)).join(t('weekday.separator', { defaultValue: '、' }))
  if (raw.includes('-')) {
    const [a, b] = raw.split('-')
    return `${wk(a)}–${wk(b)}`
  }
  return wk(raw)
}

function parseSchedule(raw: string): { expr: string; tz?: string; display: string } {
  const text = raw.trim()
  if (!text) return { expr: '', display: '未提供' }
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>
    if (parsed && typeof parsed === 'object') {
      const expr = typeof parsed.expr === 'string' ? parsed.expr.trim() : ''
      const tz = typeof parsed.tz === 'string' ? parsed.tz : undefined
      const display = expr || text
      return { expr: expr || text, tz, display }
    }
  } catch {
    // not json
  }
  return { expr: text, display: text }
}

function translateCronExpression(raw: string, t: TFunction): string {
  const { expr } = parseSchedule(raw)
  const s = expr
  const presetKeys: Record<string, string> = {
    '@hourly': 'agentSettings.hourly',
    '@daily': 'agentSettings.daily',
    '@weekly': 'agentSettings.weekly',
    '@monthly': 'agentSettings.monthly',
    '@yearly': 'agentSettings.yearly',
    '@annually': 'agentSettings.yearly',
  }
  if (presetKeys[s]) return t(presetKeys[s])
  const parts = s.split(/\s+/)
  const normalized = parts.length === 6 ? parts.slice(1) : parts
  if (normalized.length !== 5) return t('agentSettings.customCron')
  const [min, hour, day, month, week] = normalized
  const hh = hour === '*' ? '*' : hour.padStart(2, '0')
  const mm = min === '*' ? '*' : min.padStart(2, '0')

  if (min === '*' && hour === '*' && day === '*' && month === '*' && week === '*') return t('agentSettings.everyMinute')
  if (min.startsWith('*/') && hour === '*' && day === '*' && month === '*' && week === '*') {
    return t('agentSettings.everyNMinutes', { n: min.slice(2) })
  }
  if (min === '0' && hour.startsWith('*/') && day === '*' && month === '*' && week === '*') {
    return t('agentSettings.everyNHours', { n: hour.slice(2) })
  }
  if (week !== '*' && day === '*' && month === '*') {
    return t('agentSettings.weekdayAt', { weekday: translateWeekday(week, t), time: `${hh}:${mm}` })
  }
  if (day !== '*' && month === '*') {
    return t('agentSettings.monthlyAt', { day, time: `${hh}:${mm}` })
  }
  if (day !== '*' && month !== '*') {
    return t('agentSettings.yearlyAt', { month, day, time: `${hh}:${mm}` })
  }
  if (day === '*' && month === '*' && week === '*') {
    if (hour === '*') return t('agentSettings.hourlyAt', { min })
    return t('agentSettings.dailyAt', { time: `${hh}:${mm}` })
  }
  return t('agentSettings.byCronRule')
}

function summarizeCommand(command: string, t: TFunction): string {
  const raw = command.trim()
  if (!raw) return t('common.notProvided')
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (parsed && typeof parsed === 'object') {
      const method = typeof parsed.method === 'string' ? parsed.method : undefined
      const action = typeof parsed.action === 'string' ? parsed.action : undefined
      if (method) return t('agentSettings.gatewayCall', { method })
      if (action) return t('agentSettings.action', { action })
      const keys = Object.keys(parsed)
      if (keys.length > 0) return t('agentSettings.structuredCommand', { keys: keys.slice(0, 3).join(' / ') })
    }
  } catch {
    // noop
  }
  if (raw.length > 120) return `${raw.slice(0, 120)}...`
  return raw
}

export function AgentSettings() {
  const { t, i18n } = useTranslation()
  const { agentId } = useParams()
  const { data: agent, isLoading } = useAgentDetail(agentId)
  const { data: skills } = useAgentSkills(agentId)
  const { data: memoryData } = useAgentMemory(agentId)
  const { data: jobs = [] } = useCron()
  const [activeTab, setActiveTab] = useState<SettingsTab>('overview')
  const [expandedCronJob, setExpandedCronJob] = useState<string | null>(null)
  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [logContent, setLogContent] = useState<string | null>(null)
  const memoryLogs = useMemo(
    () => (memoryData?.logs ? [...memoryData.logs].sort((a, b) => b.date.localeCompare(a.date)) : []),
    [memoryData]
  )

  const loadLog = async (date: string) => {
    setSelectedLog(date)
    setLogContent(null)
    try {
      const res = await api<{ content: string }>(`/workspace/agents/${agentId}/memory/${date}`)
      setLogContent(res.content)
    } catch {
      setLogContent(t('agentSettings.loadLogFailed'))
    }
  }

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">{t('agentSettings.loading')}</div>
  if (!agent) return <div className="page-wrap text-slate-700 text-sm">{t('agentSettings.notFound')}</div>
  const safeJobs = Array.isArray(jobs) ? jobs : []

  return (
    <div className="page-wrap max-w-4xl">
      <h2 className="page-title text-xl md:text-2xl">{t('agentSettings.title')}</h2>

      <div className="panel-card p-2 md:p-2.5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Agent settings tabs">
          {settingsTabDefs.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`agent-settings-tabpanel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-white/65 text-slate-600 hover:text-slate-800 hover:bg-white'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div
        id={`agent-settings-tabpanel-${activeTab}`}
        role="tabpanel"
        className="panel-card p-5 md:p-6 space-y-5"
      >
        <div className="rounded-xl border border-slate-200/70 bg-white/55 px-3.5 py-3">
          <p className="text-xs font-semibold text-slate-700">{t(settingsTabDefs.find(tab => tab.id === activeTab)?.labelKey ?? '')}</p>
          <p className="text-xs text-slate-500 mt-1">{t(settingsTabDefs.find(tab => tab.id === activeTab)?.descKey ?? '')}</p>
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Agent Profile */}
            <div className="flex items-center gap-4">
              <AgentAvatar
                name={agent.name}
                avatarUrl={agent.avatarUrl}
                sizeClassName="w-14 h-14"
                iconClassName="w-7 h-7"
                className="rounded-2xl bg-red-50 text-slate-600"
              />
              <div className="min-w-0">
                <h3 className="text-base font-bold font-heading text-slate-900">{agent.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">@{agent.id}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">{agent.workspace}</p>
              </div>
            </div>

            {/* Current Status */}
            <OverviewStatus agentId={agent.id} />

            {/* Capability Summary */}
            <OverviewCapabilities
              agentId={agentId}
              agent={agent}
              onNavigate={setActiveTab}
            />

            {/* IDENTITY.md */}
            <EditableWorkspaceFile agentId={agentId} filename="IDENTITY.md" />

            {/* SOUL.md preview */}
            <SoulPreview agentId={agentId} onNavigate={() => setActiveTab('persona')} />
          </div>
        )}

        {activeTab === 'persona' && (
          <div className="grid gap-3 md:grid-cols-2">
            {['SOUL.md', 'USER.md', 'AGENTS.md'].map(filename => (
              <EditableWorkspaceFile key={filename} agentId={agentId} filename={filename} />
            ))}
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200/70 bg-white/55 p-3.5">
              <h3 className="text-xs font-semibold text-slate-600 mb-2">{t('agentSettings.workspaceSkills', { count: skills?.workspace.length ?? 0 })}</h3>
              {!skills?.workspace.length ? (
                <p className="text-xs text-slate-500 italic">{t('agentSettings.noWorkspaceSkills')}</p>
              ) : (
                <div className="space-y-2">
                  {skills.workspace.map(s => (
                    <div key={s.name} className="flex items-start gap-2 text-xs rounded-lg border border-emerald-100/80 bg-emerald-50/35 px-2.5 py-2">
                      <Puzzle className="w-3 h-3 text-emerald-500 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-medium text-slate-900">{s.name}</span>
                        {s.description && <span className="text-slate-600 ml-1.5">{s.description}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200/70 bg-white/55 p-3.5">
              <h3 className="text-xs font-semibold text-slate-600 mb-2">{t('agentSettings.sharedSkills', { count: skills?.shared.length ?? 0 })}</h3>
              {!skills?.shared.length ? (
                <p className="text-xs text-slate-500 italic">{t('agentSettings.noSharedSkills')}</p>
              ) : (
                <div className="space-y-2">
                  {skills.shared.map(s => (
                    <div key={s.name} className="flex items-start gap-2 text-xs rounded-lg border border-blue-100/80 bg-blue-50/35 px-2.5 py-2">
                      <Puzzle className="w-3 h-3 text-blue-500 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-medium text-slate-900">{s.name}</span>
                        {s.description && <span className="text-slate-600 ml-1.5">{s.description}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'memory' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-600">MEMORY.md</h3>
              <FilePreview content={memoryData?.memory} placeholder="No MEMORY.md" />
            </div>
            {memoryLogs.length > 0 ? (
              <div className="rounded-xl border border-slate-200/70 bg-white/55 p-3.5">
                <h3 className="text-xs font-semibold text-slate-600 mb-2.5">{t('agentSettings.dailyLogs', { count: memoryLogs.length })}</h3>
                <div className="flex flex-col gap-3 md:flex-row">
                  <div className="md:w-40 shrink-0 space-y-1 max-h-72 overflow-y-auto pr-1">
                    {memoryLogs.map(log => (
                      <button
                        key={log.date}
                        onClick={() => void loadLog(log.date)}
                        className={`w-full text-left text-xs px-2.5 py-2 rounded-lg border cursor-pointer transition-colors duration-200 ${
                          selectedLog === log.date
                            ? 'bg-red-50/85 text-slate-700 font-medium border-red-200'
                            : 'text-slate-600 hover:text-slate-700 hover:bg-white/75 border-slate-200/70'
                        }`}
                      >
                        {log.date}
                      </button>
                    ))}
                  </div>
                  <div className="flex-1 min-h-40 rounded-lg border border-slate-200/70 bg-white/65 p-3">
                    {selectedLog ? (
                      <>
                        <h4 className="text-xs text-slate-500 mb-1.5">{selectedLog}</h4>
                        <pre className="text-xs text-slate-800/80 whitespace-pre-wrap leading-relaxed">{logContent ?? 'Loading…'}</pre>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500 italic">{t('agentSettings.pickDate')}</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">{t('agentSettings.noDailyLogs')}</p>
            )}
          </div>
        )}

        {activeTab === 'cron' && (
          safeJobs.length === 0 ? (
            <p className="text-xs text-slate-500 italic">{t('agentSettings.noCron')}</p>
          ) : (
            <div className="rounded-xl border border-slate-200/70 bg-white/60 divide-y divide-slate-200/70">
              {safeJobs.map((job, index) => (
                <div key={String((job as { id?: unknown }).id ?? index)} className="p-3.5 text-xs space-y-2.5">
                  {(() => {
                    const scheduleRaw = asText((job as { schedule?: unknown }).schedule)
                    const schedule = parseSchedule(scheduleRaw)
                    return (
                      <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{t('agentSettings.taskIndex', { index: index + 1 })}</p>
                      <p className="text-slate-600 mt-0.5">
                        {t('agentSettings.executionTime')}{translateCronExpression(scheduleRaw, t)}
                        {schedule.tz ? t('agentSettings.timezone', { tz: schedule.tz }) : ''}
                      </p>
                    </div>
                    <span
                      className={`soft-chip ${
                        job.lastStatus === 'ok'
                          ? 'bg-emerald-50 text-emerald-700'
                          : job.lastStatus === 'error'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {job.lastStatus === 'ok' ? t('agentSettings.lastStatusOk') : job.lastStatus === 'error' ? t('agentSettings.lastStatusError') : t('agentSettings.noExecutionRecord')}
                    </span>
                  </div>

                  <div className="text-slate-600">
                    <span className="text-slate-500">{t('agentSettings.commandContent')}</span>
                    <span className="text-slate-700 break-words">{summarizeCommand(asText((job as { command?: unknown }).command), t)}</span>
                  </div>

                  <div className="grid gap-1 text-slate-600 md:grid-cols-2">
                    <p><span className="text-slate-500">{t('agentSettings.nextRun')}</span><span className="text-slate-700">{formatDateTime(job.nextRunAt, t, i18n.language)}</span>（{formatRelative(job.nextRunAt, t)}）</p>
                    <p><span className="text-slate-500">{t('agentSettings.lastRun')}</span><span className="text-slate-700">{formatDateTime(job.lastRunAt, t, i18n.language)}</span>（{formatRelative(job.lastRunAt, t)}）</p>
                  </div>

                  <p className="text-slate-500">{t('agentSettings.expression')}<code className="text-[11px] text-slate-700">{schedule.display}</code></p>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setExpandedCronJob(prev => prev === String((job as { id?: unknown }).id ?? index) ? null : String((job as { id?: unknown }).id ?? index))}
                      className="text-[11px] text-slate-500 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3 h-3" />
                      {t('cron.history', { defaultValue: 'History' })}
                    </button>
                    {expandedCronJob === String((job as { id?: unknown }).id ?? index) && (
                      <CronRunHistory jobId={String((job as { id?: unknown }).id ?? index)} />
                    )}
                  </div>
                      </>
                    )
                  })()}
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'config' && (
          <div className="grid gap-3">
            {['TOOLS.md', 'HEARTBEAT.md', 'BOOT.md'].map(filename => (
              <EditableWorkspaceFile key={filename} agentId={agentId} filename={filename} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function CronRunHistory({ jobId }: { jobId: string }) {
  const { t } = useTranslation()
  const { data, isLoading } = useCronRuns(jobId)
  const runs = data?.runs ?? []

  if (isLoading) return <p className="text-[11px] text-slate-400 mt-2">{t('common.loading', { defaultValue: 'Loading...' })}</p>
  if (runs.length === 0) return <p className="text-[11px] text-slate-400 mt-2">{t('cron.noRuns', { defaultValue: 'No run history' })}</p>

  return (
    <div className="mt-2 space-y-1.5">
      {runs.map(run => (
        <div key={run.id} className="flex items-center gap-3 text-[11px] py-1.5 px-2 rounded-lg bg-slate-50/60">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            run.status === 'ok' ? 'bg-emerald-500' :
            run.status === 'error' ? 'bg-rose-500' :
            'bg-amber-500 animate-pulse'
          }`} />
          <span className="text-slate-600">{new Date(run.startedAt).toLocaleString()}</span>
          {run.duration != null && (
            <span className="text-slate-400">{t('cron.duration', { defaultValue: 'Duration' })}: {run.duration}ms</span>
          )}
          <span className={`ml-auto font-medium ${
            run.status === 'ok' ? 'text-emerald-600' :
            run.status === 'error' ? 'text-rose-600' :
            'text-amber-600'
          }`}>
            {run.status}
          </span>
        </div>
      ))}
    </div>
  )
}

function EditableWorkspaceFile({ agentId, filename }: { agentId: string | undefined; filename: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data, isLoading } = useWorkspaceFile(agentId, filename)
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [feedbackIsError, setFeedbackIsError] = useState(false)

  useEffect(() => {
    if (!isEditing) setDraft(data?.content ?? '')
  }, [data?.content, isEditing])

  const canSave = !saving && isEditing && !!agentId

  const onEdit = () => {
    setDraft(data?.content ?? '')
    setFeedback(null)
    setIsEditing(true)
  }

  const onCancel = () => {
    setDraft(data?.content ?? '')
    setFeedback(null)
    setIsEditing(false)
  }

  const onSave = async () => {
    if (!agentId) return
    setSaving(true)
    setFeedback(null)
    try {
      await api<{ ok: boolean }>(`/workspace/agents/${agentId}/file/${filename}`, {
        method: 'PUT',
        body: JSON.stringify({ content: draft }),
      })
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['workspace-file', agentId, filename] }),
        qc.invalidateQueries({ queryKey: ['agent', agentId] }),
      ])
      if (filename === 'MEMORY.md') {
        await qc.invalidateQueries({ queryKey: ['agent-memory', agentId] })
      }
      setFeedbackIsError(false)
      setFeedback(t('common.saved'))
      setIsEditing(false)
    } catch {
      setFeedbackIsError(true)
      setFeedback(t('common.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200/70 bg-white/55 p-3.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-600">{filename}</h3>
        {!isLoading && (
          <div className="flex items-center gap-1.5">
            {!isEditing ? (
              <button type="button" className="soft-btn-secondary text-xs px-2.5 py-1.5" onClick={onEdit}>
                <Pencil className="w-3.5 h-3.5 mr-1" />
                {t('common.edit')}
              </button>
            ) : (
              <>
                <button type="button" className="soft-btn-secondary text-xs px-2.5 py-1.5" onClick={onCancel} disabled={saving}>
                  <Ban className="w-3.5 h-3.5 mr-1" />
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="soft-btn-primary text-xs px-2.5 py-1.5 disabled:opacity-60"
                  onClick={() => void onSave()}
                  disabled={!canSave}
                >
                  <Save className="w-3.5 h-3.5 mr-1" />
                  {saving ? t('common.saving') : t('common.save')}
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {isLoading ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : isEditing ? (
        <textarea
          className="soft-input min-h-52 font-mono text-xs leading-relaxed resize-y"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
        />
      ) : (
        <FilePreview content={data?.content} />
      )}
      {feedback && <p className={`text-xs ${feedbackIsError ? 'text-rose-600' : 'text-emerald-600'}`}>{feedback}</p>}
    </div>
  )
}

function OverviewStatus({ agentId }: { agentId: string }) {
  const { t } = useTranslation()
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const runs = agentRuns.filter(r => r.agentId === agentId)
  const activeRun = runs.find(r => r.status === 'running' || r.status === 'thinking' || r.status === 'tool_call')
  const lastRun = runs[0]

  let statusText: string
  let isActive = false

  if (activeRun) {
    isActive = true
    if (activeRun.status === 'thinking') {
      statusText = t('dashboard.thinking')
    } else if (activeRun.status === 'tool_call') {
      const lastToolEvent = [...activeRun.events].reverse().find(e => e.type === 'tool_call')
      const toolName = lastToolEvent && 'toolName' in lastToolEvent ? lastToolEvent.toolName : 'tool'
      statusText = t('dashboard.calling', { tool: toolName })
    } else {
      statusText = t('dashboard.writing')
    }
  } else if (lastRun?.endedAt) {
    const diff = Date.now() - lastRun.endedAt
    const seconds = Math.floor(diff / 1000)
    let ago: string
    if (seconds < 60) ago = '<1m'
    else if (seconds < 3600) ago = `${Math.floor(seconds / 60)}m`
    else if (seconds < 86400) ago = `${Math.floor(seconds / 3600)}h`
    else ago = `${Math.floor(seconds / 86400)}d`
    statusText = t('dashboard.idleSince', { time: ago })
  } else {
    statusText = t('dashboard.idle')
  }

  return (
    <div className="rounded-xl border border-slate-200/70 bg-white/55 px-3.5 py-3 flex items-center gap-3">
      <span className={`w-2 h-2 rounded-full shrink-0 ${
        isActive ? 'bg-red-400 animate-pulse' : 'bg-slate-300'
      }`} />
      <div>
        <p className="text-xs font-semibold text-slate-700">{t('agentSettings.currentStatus')}</p>
        <p className="text-xs text-slate-600 mt-0.5">{statusText}</p>
      </div>
    </div>
  )
}

function OverviewCapabilities({
  agentId,
  agent,
  onNavigate,
}: {
  agentId: string | undefined
  agent: AgentDetail
  onNavigate: (tab: SettingsTab) => void
}) {
  const { t } = useTranslation()
  const { data: skills } = useAgentSkills(agentId)
  const { data: memoryData } = useAgentMemory(agentId)
  const { data: jobs = [] } = useCron()

  const skillCount = (skills?.workspace.length ?? 0) + (skills?.shared.length ?? 0)
  const memoryCount = memoryData?.logs?.length ?? 0
  const safeJobs = Array.isArray(jobs) ? jobs : []
  const cronCount = safeJobs.length

  const cards: Array<{
    label: string
    count: number
    hasCapability: boolean
    tab: SettingsTab
    color: string
  }> = [
    {
      label: t('agentSettings.capSkills'),
      count: skillCount,
      hasCapability: agent.hasSkills,
      tab: 'skills',
      color: skillCount > 0 ? 'border-emerald-200 bg-emerald-50/50 text-emerald-700' : 'border-slate-200/70 bg-slate-50/50 text-slate-400',
    },
    {
      label: t('agentSettings.capMemory'),
      count: memoryCount,
      hasCapability: agent.hasMemory,
      tab: 'memory',
      color: agent.hasMemory ? 'border-blue-200 bg-blue-50/50 text-blue-700' : 'border-slate-200/70 bg-slate-50/50 text-slate-400',
    },
    {
      label: t('agentSettings.capCron'),
      count: cronCount,
      hasCapability: cronCount > 0,
      tab: 'cron',
      color: cronCount > 0 ? 'border-amber-200 bg-amber-50/50 text-amber-700' : 'border-slate-200/70 bg-slate-50/50 text-slate-400',
    },
  ]

  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map(card => (
        <button
          key={card.tab}
          type="button"
          onClick={() => onNavigate(card.tab)}
          className={`rounded-xl border px-3 py-3 text-left cursor-pointer transition-all hover:shadow-sm ${card.color}`}
        >
          <p className="text-lg font-bold">{card.hasCapability ? t('agentSettings.capCount', { count: card.count }) : t('agentSettings.capNone')}</p>
          <p className="text-[11px] mt-0.5 opacity-75">{card.label}</p>
        </button>
      ))}
    </div>
  )
}

function SoulPreview({ agentId, onNavigate }: { agentId: string | undefined; onNavigate: () => void }) {
  const { t } = useTranslation()
  const { data, isLoading } = useWorkspaceFile(agentId, 'SOUL.md')

  if (isLoading) return null
  if (!data?.content) return null

  const lines = data.content.split('\n')
  const preview = lines.slice(0, 4).join('\n')
  const truncated = lines.length > 4

  return (
    <div className="rounded-xl border border-slate-200/70 bg-white/55 p-3.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-600">SOUL.md</h3>
        <button
          type="button"
          onClick={onNavigate}
          className="text-[11px] text-red-600 hover:text-red-700 cursor-pointer font-medium"
        >
          {t('agentSettings.viewFull')}
        </button>
      </div>
      <pre className="text-xs text-slate-800/80 whitespace-pre-wrap leading-relaxed rounded-xl border border-slate-200/70 bg-white/65 p-3">
        {preview}{truncated ? '\n…' : ''}
      </pre>
    </div>
  )
}
