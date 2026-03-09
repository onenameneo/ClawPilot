import { useState } from 'react'
import type { AgentRun } from '../types/openclaw'

const STATUS_BORDER: Record<string, string> = {
  running:   'border-blue-600',
  thinking:  'border-purple-600',
  tool_call: 'border-yellow-600',
  complete:  'border-gray-700',
  error:     'border-red-700',
}

const STATUS_DOT: Record<string, string> = {
  running:   'bg-blue-500 animate-pulse',
  thinking:  'bg-purple-500 animate-pulse',
  tool_call: 'bg-yellow-500',
  complete:  'bg-green-600',
  error:     'bg-red-600',
}

export function AgentRunCard({ run }: { run: AgentRun }) {
  const [expanded, setExpanded] = useState(
    run.status !== 'complete' && run.status !== 'error'
  )
  const duration = run.endedAt
    ? `${((run.endedAt - run.startedAt) / 1000).toFixed(1)}s`
    : 'running…'
  const totalTokens = (run.inputTokens ?? 0) + (run.outputTokens ?? 0)

  return (
    <div className={`border rounded-lg p-3 mb-2 bg-gray-900 ${STATUS_BORDER[run.status] ?? 'border-gray-700'}`}>
      <button
        className="w-full flex items-center gap-3 text-left"
        onClick={() => setExpanded(e => !e)}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[run.status] ?? 'bg-gray-500'}`} />
        <span className="font-mono text-xs text-gray-400 flex-1 truncate">
          {run.sessionId ? `session:${run.sessionId.slice(0, 8)}` : run.id.slice(0, 12)}
        </span>
        <span className="text-xs text-gray-500 shrink-0">{duration}</span>
        {totalTokens > 0 && (
          <span className="text-xs text-gray-500 shrink-0">{totalTokens.toLocaleString()} tok</span>
        )}
        <span className="text-gray-600 text-xs shrink-0">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && run.events.length > 0 && (
        <div className="mt-3 space-y-1.5 ml-5 border-l border-gray-800 pl-3">
          {run.events.map((ev, i) => {
            if (ev.type === 'thinking') {
              return (
                <div key={i} className="text-xs text-purple-300 italic">{ev.text}</div>
              )
            }
            if (ev.type === 'tool_call') {
              return (
                <div key={i} className="text-xs">
                  <span className="text-yellow-300">→ </span>
                  <span className="font-mono text-yellow-200">{ev.toolName}</span>
                  {ev.args !== undefined && (
                    <pre className="text-gray-500 ml-4 mt-0.5 whitespace-pre-wrap break-all text-xs max-h-24 overflow-y-auto">
                      {JSON.stringify(ev.args, null, 2)}
                    </pre>
                  )}
                </div>
              )
            }
            if (ev.type === 'tool_result') {
              return (
                <div key={i} className="text-xs text-green-300 ml-4">
                  ← <span className="text-gray-400 font-mono">
                    {String(JSON.stringify(ev.result)).slice(0, 200)}
                  </span>
                </div>
              )
            }
            if (ev.type === 'text') {
              return (
                <div key={i} className="text-xs text-gray-200 whitespace-pre-wrap">{ev.text}</div>
              )
            }
            if (ev.type === 'error') {
              return (
                <div key={i} className="text-xs text-red-400">Error: {ev.message}</div>
              )
            }
            return null
          })}
        </div>
      )}
    </div>
  )
}
