import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAgentDetail, useAgentSkills, useAgentMemory, useWorkspaceFile } from '../../hooks/useAgents'
import { useCron } from '../../hooks/useCron'
import { FileText, Puzzle, Brain, User, Clock, Settings, Check, X } from 'lucide-react'
import { api } from '../../lib/api'

function FilePreview({ content, placeholder = 'Not found' }: { content?: string | null; placeholder?: string }) {
  if (!content) return <p className="text-xs text-slate-500 italic">{placeholder}</p>
  return <pre className="text-xs text-slate-800/75 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">{content}</pre>
}

type SettingsTab = 'identity' | 'persona' | 'skills' | 'memory' | 'cron' | 'config'

const settingsTabs: Array<{ id: SettingsTab; label: string; icon: typeof FileText }> = [
  { id: 'identity', label: 'Identity', icon: FileText },
  { id: 'persona', label: 'Persona', icon: User },
  { id: 'skills', label: 'Skills', icon: Puzzle },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'cron', label: 'Cron', icon: Clock },
  { id: 'config', label: 'Config', icon: Settings },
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

export function AgentSettings() {
  const { agentId } = useParams()
  const { data: agent, isLoading } = useAgentDetail(agentId)
  const { data: skills } = useAgentSkills(agentId)
  const { data: memoryData } = useAgentMemory(agentId)
  const { data: jobs = [] } = useCron()
  const [activeTab, setActiveTab] = useState<SettingsTab>('identity')
  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [logContent, setLogContent] = useState<string | null>(null)

  const loadLog = async (date: string) => {
    setSelectedLog(date)
    setLogContent(null)
    try {
      const res = await api<{ content: string }>(`/workspace/agents/${agentId}/memory/${date}`)
      setLogContent(res.content)
    } catch {
      setLogContent('Failed to load log')
    }
  }

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">Loading settings…</div>
  if (!agent) return <div className="page-wrap text-slate-700 text-sm">Agent not found</div>
  const safeJobs = Array.isArray(jobs) ? jobs : []

  return (
    <div className="page-wrap max-w-4xl">
      <h2 className="page-title text-xl md:text-2xl">Agent Settings</h2>

      <div className="panel-card p-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Agent settings tabs">
          {settingsTabs.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`agent-settings-tabpanel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-red-600 text-white'
                  : 'bg-white/65 text-slate-600 hover:text-slate-800 hover:bg-white'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div
        id={`agent-settings-tabpanel-${activeTab}`}
        role="tabpanel"
        className="panel-card p-5 md:p-6 space-y-4"
      >
        {activeTab === 'identity' && (
          <div className="space-y-4">
            {agent.files['IDENTITY.md'] && <FilePreview content={agent.files['IDENTITY.md']} />}
            <div className="flex gap-3 text-xs pt-2 border-t border-slate-200/70">
              <div className={`flex items-center gap-1 ${agent.hasSOUL ? 'text-slate-600' : 'text-slate-500'}`}>
                SOUL.md {agent.hasSOUL ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
              </div>
              <div className={`flex items-center gap-1 ${agent.hasMemory ? 'text-slate-600' : 'text-slate-500'}`}>
                Memory {agent.hasMemory ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
              </div>
              <div className={`flex items-center gap-1 ${agent.hasSkills ? 'text-emerald-600' : 'text-slate-500'}`}>
                Skills {agent.hasSkills ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'persona' && (
          <div className="space-y-4">
            {['SOUL.md', 'USER.md', 'AGENTS.md'].map(filename => (
              <div key={filename}>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">{filename}</h3>
                <FilePreview content={agent.files[filename]} />
              </div>
            ))}
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Workspace Skills ({skills?.workspace.length ?? 0})</h3>
              {!skills?.workspace.length ? (
                <p className="text-xs text-slate-500 italic">No workspace skills</p>
              ) : (
                <div className="space-y-1.5">
                  {skills.workspace.map(s => (
                    <div key={s.name} className="flex items-start gap-2 text-xs">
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
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Shared Skills ({skills?.shared.length ?? 0})</h3>
              {!skills?.shared.length ? (
                <p className="text-xs text-slate-500 italic">No shared skills</p>
              ) : (
                <div className="space-y-1.5">
                  {skills.shared.map(s => (
                    <div key={s.name} className="flex items-start gap-2 text-xs">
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
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">MEMORY.md</h3>
              <FilePreview content={memoryData?.memory} placeholder="No MEMORY.md" />
            </div>
            {memoryData?.logs && memoryData.logs.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-2">Daily Logs ({memoryData.logs.length})</h3>
                <div className="flex gap-4">
                  <div className="w-32 shrink-0 space-y-0.5">
                    {memoryData.logs.map(log => (
                      <button
                        key={log.date}
                        onClick={() => void loadLog(log.date)}
                        className={`w-full text-left text-xs px-2 py-1.5 rounded cursor-pointer transition-colors duration-200 ${
                          selectedLog === log.date ? 'bg-red-50 text-slate-700 font-medium' : 'text-slate-600 hover:text-slate-700 hover:bg-white/55'
                        }`}
                      >
                        {log.date}
                      </button>
                    ))}
                  </div>
                  {selectedLog && (
                    <div className="flex-1 bg-white/45 border border-slate-200/70 rounded-lg p-3">
                      <h4 className="text-xs text-slate-500 mb-1.5">{selectedLog}</h4>
                      <pre className="text-xs text-slate-800/75 whitespace-pre-wrap">{logContent ?? 'Loading…'}</pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'cron' && (
          safeJobs.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No cron jobs</p>
          ) : (
            <div className="space-y-2">
              {safeJobs.map((job, index) => (
                <div key={String((job as { id?: unknown }).id ?? index)} className="flex items-center gap-3 text-xs">
                  <code className="text-slate-700 font-mono shrink-0">{asText((job as { schedule?: unknown }).schedule)}</code>
                  <span className="text-slate-800 flex-1 truncate">{asText((job as { command?: unknown }).command)}</span>
                  {job.lastStatus && (
                    <span className={job.lastStatus === 'ok' ? 'text-emerald-600' : 'text-rose-500'}>{job.lastStatus}</span>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'config' && (
          <div className="space-y-4">
            {['TOOLS.md', 'HEARTBEAT.md', 'BOOT.md'].map(filename => (
              <ConfigFile key={filename} agentId={agentId} filename={filename} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ConfigFile({ agentId, filename }: { agentId: string | undefined; filename: string }) {
  const { data, isLoading } = useWorkspaceFile(agentId, filename)
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-500 mb-1.5">{filename}</h3>
      {isLoading ? (
        <p className="text-xs text-slate-500">Loading…</p>
      ) : (
        <FilePreview content={data?.content} />
      )}
    </div>
  )
}
