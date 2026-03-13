import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AgentRun } from '../types/openclaw'

const STATUS_BORDER: Record<string, string> = {
  running:   'border-blue-200/80',
  thinking:  'border-slate-300/80',
  tool_call: 'border-amber-200/80',
  complete:  'border-slate-200/80',
  error:     'border-rose-200/80',
}

const STATUS_DOT: Record<string, string> = {
  running:   'bg-blue-500 animate-pulse',
  thinking:  'bg-slate-500 animate-pulse',
  tool_call: 'bg-amber-500',
  complete:  'bg-emerald-500',
  error:     'bg-red-500',
}

export function AgentRunCard({ run }: { run: AgentRun }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(
    run.status !== 'complete' && run.status !== 'error'
  )
  const sessionRef = run.sessionKey ?? run.sessionId
  const duration = run.endedAt
    ? `${((run.endedAt - run.startedAt) / 1000).toFixed(1)}s`
    : t('agentRunCard.running')
  const totalTokens = (run.inputTokens ?? 0) + (run.outputTokens ?? 0)

  return (
    <div className={`panel-card p-3 mb-3 ${STATUS_BORDER[run.status] ?? 'border-slate-200/80'}`}>
      <button
        className="w-full flex items-center gap-3 text-left cursor-pointer"
        onClick={() => setExpanded(e => !e)}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[run.status] ?? 'bg-gray-400'}`} />
        <span className="font-mono text-xs text-slate-600 flex-1 truncate">
          {sessionRef ? `session:${sessionRef.slice(0, 8)}` : run.id.slice(0, 12)}
        </span>
        <span className="text-xs text-slate-500 shrink-0">{duration}</span>
        {totalTokens > 0 && (
          <span className="text-xs text-slate-500 shrink-0">{totalTokens.toLocaleString()} tok</span>
        )}
        <span className="text-slate-400 text-xs shrink-0 transition-transform">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && run.events.length > 0 && (
        <div className="mt-3 space-y-1.5 ml-5 border-l border-slate-200/80 pl-3">
          {run.events.map((ev, i) => {
            if (ev.type === 'thinking') {
              return (
                <div key={i} className="text-xs text-slate-600 italic">{ev.text}</div>
              )
            }
            if (ev.type === 'tool_call') {
              return (
                <div key={i} className="text-xs">
                  <span className="text-amber-600">→ </span>
                  <span className="font-mono text-amber-700">{ev.toolName}</span>
                  {ev.args !== undefined && (
                    <pre className="text-slate-500 ml-4 mt-0.5 whitespace-pre-wrap break-all text-xs max-h-24 overflow-y-auto">
                      {JSON.stringify(ev.args, null, 2)}
                    </pre>
                  )}
                </div>
              )
            }
            if (ev.type === 'tool_result') {
              return (
                <div key={i} className="text-xs text-emerald-600 ml-4">
                  ← <span className="text-slate-500 font-mono">
                    {String(JSON.stringify(ev.result)).slice(0, 200)}
                  </span>
                </div>
              )
            }
            if (ev.type === 'text') {
              return (
                <div key={i} className="text-xs text-slate-800/85 whitespace-pre-wrap">{ev.text}</div>
              )
            }
            if (ev.type === 'error') {
              return (
                <div key={i} className="text-xs text-rose-500">Error: {ev.message}</div>
              )
            }
            return null
          })}
        </div>
      )}
    </div>
  )
}
