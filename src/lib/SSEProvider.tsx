import { useEffect, useRef } from 'react'
import { useGatewayStore } from '../store'
import type { AgentRun } from '../types/openclaw'

/**
 * SSEProvider replaces GatewayProvider.
 * Connects to the backend SSE stream and dispatches events to the Zustand store.
 */
export function SSEProvider({ children }: { children: React.ReactNode }) {
  const { setConnectionStatus, upsertAgentRun } = useGatewayStore()
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    const es = new EventSource('/api/runtime/stream')
    esRef.current = es

    es.addEventListener('gateway.status', (e) => {
      try {
        const data = JSON.parse(e.data) as { status: string }
        setConnectionStatus(data.status as 'connected' | 'disconnected' | 'error')
      } catch { /* ignore */ }
    })

    // Agent events
    const agentEvents = [
      'agent.thinking', 'agent.tool_call', 'agent.tool_result',
      'agent.text', 'agent.complete', 'agent.error',
    ]

    for (const eventType of agentEvents) {
      es.addEventListener(eventType, (e) => {
        try {
          const p = JSON.parse(e.data) as Record<string, unknown>
          const runId = p.runId as string | undefined
          if (!runId) return

          const store = useGatewayStore.getState()
          const existingRun = store.agentRuns.find(r => r.id === runId)
          const base: AgentRun = existingRun ?? {
            id: runId,
            sessionId: p.sessionId as string | undefined,
            status: 'running',
            startedAt: Date.now(),
            events: [],
          }

          const updated: AgentRun = { ...base, events: [...base.events] }

          if (eventType === 'agent.thinking') {
            updated.status = 'thinking'
            updated.events.push({ type: 'thinking', text: p.text as string, ts: Date.now() })
          } else if (eventType === 'agent.tool_call') {
            updated.status = 'tool_call'
            updated.events.push({ type: 'tool_call', toolName: p.toolName as string, args: p.args, ts: Date.now() })
          } else if (eventType === 'agent.tool_result') {
            updated.events.push({ type: 'tool_result', toolName: p.toolName as string, result: p.result, ts: Date.now() })
          } else if (eventType === 'agent.text') {
            updated.events.push({ type: 'text', text: p.text as string, ts: Date.now() })
          } else if (eventType === 'agent.complete') {
            updated.status = 'complete'
            updated.endedAt = Date.now()
            updated.inputTokens = p.inputTokens as number | undefined
            updated.outputTokens = p.outputTokens as number | undefined
          } else if (eventType === 'agent.error') {
            updated.status = 'error'
            updated.endedAt = Date.now()
            updated.events.push({ type: 'error', message: p.message as string, ts: Date.now() })
          }

          upsertAgentRun(updated)
        } catch { /* ignore */ }
      })
    }

    es.onerror = () => {
      setConnectionStatus('error')
      // EventSource auto-reconnects
    }

    es.onopen = () => {
      // Status will come from the gateway.status event
    }

    return () => {
      es.close()
      esRef.current = null
    }
  }, [setConnectionStatus, upsertAgentRun])

  return <>{children}</>
}
