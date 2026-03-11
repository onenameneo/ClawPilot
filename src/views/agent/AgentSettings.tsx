import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAgentDetail, useAgentSkills, useAgentMemory, useWorkspaceFile } from '../../hooks/useAgents'
import { useCron } from '../../hooks/useCron'
import { ChevronDown, ChevronRight, FileText, Puzzle, Brain, User, Clock, Settings, Check, X } from 'lucide-react'
import { api } from '../../lib/api'

function Section({ title, icon: Icon, children, defaultOpen = false }: { title: string; icon: typeof FileText; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-gray-200/60 rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors duration-200 cursor-pointer"
      >
        <Icon className="w-4 h-4 text-red-500 shrink-0" />
        <span className="text-sm font-semibold text-gray-800 flex-1 text-left">{title}</span>
        {open ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
      </button>
      {open && <div className="px-5 py-4 bg-white">{children}</div>}
    </div>
  )
}

function FilePreview({ content, placeholder = 'Not found' }: { content?: string | null; placeholder?: string }) {
  if (!content) return <p className="text-xs text-gray-400 italic">{placeholder}</p>
  return <pre className="text-xs text-gray-600 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">{content}</pre>
}

export function AgentSettings() {
  const { agentId } = useParams()
  const { data: agent, isLoading } = useAgentDetail(agentId)
  const { data: skills } = useAgentSkills(agentId)
  const { data: memoryData } = useAgentMemory(agentId)
  const { data: jobs = [] } = useCron()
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

  if (isLoading) return <div className="p-6 text-gray-400 text-sm">Loading settings…</div>
  if (!agent) return <div className="p-6 text-gray-500 text-sm">Agent not found</div>

  return (
    <div className="p-6 space-y-3 max-w-3xl">
      <h2 className="text-lg font-bold font-heading text-gray-900 mb-4">Agent Settings</h2>

      {/* Identity & Capabilities */}
      <Section title="Identity & Capabilities" icon={FileText} defaultOpen>
        <div className="space-y-4">
          {agent.files['IDENTITY.md'] && (
            <FilePreview content={agent.files['IDENTITY.md']} />
          )}
          <div className="flex gap-3 text-xs pt-2 border-t border-gray-100">
            <div className={`flex items-center gap-1 ${agent.hasSOUL ? 'text-red-500' : 'text-gray-400'}`}>
              SOUL.md {agent.hasSOUL ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
            </div>
            <div className={`flex items-center gap-1 ${agent.hasMemory ? 'text-blue-500' : 'text-gray-400'}`}>
              Memory {agent.hasMemory ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
            </div>
            <div className={`flex items-center gap-1 ${agent.hasSkills ? 'text-emerald-500' : 'text-gray-400'}`}>
              Skills {agent.hasSkills ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
            </div>
          </div>
        </div>
      </Section>

      {/* Persona */}
      <Section title="Persona" icon={User}>
        <div className="space-y-4">
          {['SOUL.md', 'USER.md', 'AGENTS.md'].map(filename => (
            <div key={filename}>
              <h3 className="text-xs font-semibold text-gray-500 mb-1.5">{filename}</h3>
              <FilePreview content={agent.files[filename]} />
            </div>
          ))}
        </div>
      </Section>

      {/* Skills */}
      <Section title="Skills" icon={Puzzle}>
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 mb-2">Workspace Skills ({skills?.workspace.length ?? 0})</h3>
            {!skills?.workspace.length ? (
              <p className="text-xs text-gray-400 italic">No workspace skills</p>
            ) : (
              <div className="space-y-1.5">
                {skills.workspace.map(s => (
                  <div key={s.name} className="flex items-start gap-2 text-xs">
                    <Puzzle className="w-3 h-3 text-emerald-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-medium text-gray-800">{s.name}</span>
                      {s.description && <span className="text-gray-500 ml-1.5">{s.description}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-xs font-semibold text-gray-500 mb-2">Shared Skills ({skills?.shared.length ?? 0})</h3>
            {!skills?.shared.length ? (
              <p className="text-xs text-gray-400 italic">No shared skills</p>
            ) : (
              <div className="space-y-1.5">
                {skills.shared.map(s => (
                  <div key={s.name} className="flex items-start gap-2 text-xs">
                    <Puzzle className="w-3 h-3 text-blue-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-medium text-gray-800">{s.name}</span>
                      {s.description && <span className="text-gray-500 ml-1.5">{s.description}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* Memory */}
      <Section title="Memory" icon={Brain}>
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 mb-1.5">MEMORY.md</h3>
            <FilePreview content={memoryData?.memory} placeholder="No MEMORY.md" />
          </div>
          {memoryData?.logs && memoryData.logs.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 mb-2">Daily Logs ({memoryData.logs.length})</h3>
              <div className="flex gap-4">
                <div className="w-32 shrink-0 space-y-0.5">
                  {memoryData.logs.map(log => (
                    <button
                      key={log.date}
                      onClick={() => void loadLog(log.date)}
                      className={`w-full text-left text-xs px-2 py-1.5 rounded cursor-pointer transition-colors duration-200 ${
                        selectedLog === log.date ? 'bg-red-50 text-red-600 font-medium' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {log.date}
                    </button>
                  ))}
                </div>
                {selectedLog && (
                  <div className="flex-1 bg-gray-50 rounded-lg p-3">
                    <h4 className="text-xs text-gray-400 mb-1.5">{selectedLog}</h4>
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap">{logContent ?? 'Loading…'}</pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* Cron */}
      <Section title="Cron Jobs" icon={Clock}>
        {jobs.length === 0 ? (
          <p className="text-xs text-gray-400 italic">No cron jobs</p>
        ) : (
          <div className="space-y-2">
            {jobs.map(job => (
              <div key={job.id} className="flex items-center gap-3 text-xs">
                <code className="text-red-600 font-mono shrink-0">{job.schedule}</code>
                <span className="text-gray-700 flex-1 truncate">{job.command}</span>
                {job.lastStatus && (
                  <span className={job.lastStatus === 'ok' ? 'text-emerald-500' : 'text-red-400'}>{job.lastStatus}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Config Files */}
      <Section title="Config Files" icon={Settings}>
        <div className="space-y-4">
          {['TOOLS.md', 'HEARTBEAT.md', 'BOOT.md'].map(filename => (
            <ConfigFile key={filename} agentId={agentId} filename={filename} />
          ))}
        </div>
      </Section>
    </div>
  )
}

function ConfigFile({ agentId, filename }: { agentId: string | undefined; filename: string }) {
  const { data, isLoading } = useWorkspaceFile(agentId, filename)
  return (
    <div>
      <h3 className="text-xs font-semibold text-gray-500 mb-1.5">{filename}</h3>
      {isLoading ? (
        <p className="text-xs text-gray-400">Loading…</p>
      ) : (
        <FilePreview content={data?.content} />
      )}
    </div>
  )
}
