// src/lib/GatewayProvider.tsx
import { useEffect } from 'react'
import { initClients, getWsClient } from './client'
import { useGatewayStore } from '../store'
import type { ChannelStatus, AgentRun, AgentRunEvent } from '../types/openclaw'

export function GatewayProvider({ children }: { children: React.ReactNode }) {
  const { config, setConnectionStatus, setChannels, upsertAgentRun } = useGatewayStore()

  useEffect(() => {
    if (!config.token) return

    const { wsClient } = initClients(config.url, config.token, {
      onStatusChange: setConnectionStatus,
    })

    const unsub = wsClient.onEvent((method, params) => {
      const p = params as Record<string, unknown>

      if (method === 'channels.status') {
        setChannels(p as unknown as ChannelStatus[])
        return
      }

      // Agent run events
      if (method.startsWith('agent.')) {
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

        if (method === 'agent.thinking') {
          updated.status = 'thinking'
          updated.events.push({ type: 'thinking', text: p.text as string, ts: Date.now() })
        } else if (method === 'agent.tool_call') {
          updated.status = 'tool_call'
          updated.events.push({ type: 'tool_call', toolName: p.toolName as string, args: p.args, ts: Date.now() })
        } else if (method === 'agent.tool_result') {
          updated.events.push({ type: 'tool_result', toolName: p.toolName as string, result: p.result, ts: Date.now() })
        } else if (method === 'agent.text') {
          updated.events.push({ type: 'text', text: p.text as string, ts: Date.now() })
        } else if (method === 'agent.complete') {
          updated.status = 'complete'
          updated.endedAt = Date.now()
          updated.inputTokens = p.inputTokens as number | undefined
          updated.outputTokens = p.outputTokens as number | undefined
        } else if (method === 'agent.error') {
          updated.status = 'error'
          updated.endedAt = Date.now()
          updated.events.push({ type: 'error', message: p.message as string, ts: Date.now() })
        }

        upsertAgentRun(updated)
      }
    })

    wsClient.connect()

    return () => {
      unsub()
      wsClient.disconnect()
    }
  }, [config.url, config.token, setConnectionStatus, setChannels, upsertAgentRun])

  return <>{children}</>
}
