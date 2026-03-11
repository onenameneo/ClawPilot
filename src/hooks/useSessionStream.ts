import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../store'
import type { AgentRunEvent } from '../types/openclaw'
import { create } from 'zustand'

// Lightweight store for live streaming state per session
interface StreamState {
  liveEvents: AgentRunEvent[]
  isStreaming: boolean
  statusLabel: string
  pushEvent: (evt: AgentRunEvent) => void
  setStreaming: (v: boolean, label?: string) => void
  clear: () => void
}

export const useStreamStore = create<StreamState>((set) => ({
  liveEvents: [],
  isStreaming: false,
  statusLabel: 'idle',
  pushEvent: (evt) =>
    set((s) => ({ liveEvents: [...s.liveEvents, evt] })),
  setStreaming: (v, label) =>
    set({ isStreaming: v, statusLabel: label ?? (v ? 'running' : 'idle') }),
  clear: () =>
    set({ liveEvents: [], isStreaming: false, statusLabel: 'idle' }),
}))

/**
 * Watch agent runs from the global store (populated via SSE by SSEProvider)
 * and extract live events for the active session.
 */
export function useSessionStream(sessionKey: string | null) {
  const qc = useQueryClient()
  const { clear, pushEvent, setStreaming } = useStreamStore()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  // Clear live events when session changes
  useEffect(() => {
    clear()
  }, [sessionKey, clear])

  // Watch for agent runs matching this session
  useEffect(() => {
    if (!sessionKey) return

    // Find active runs for this session
    const activeRun = agentRuns.find((r) => {
      const runSession = r.sessionKey ?? r.sessionId
      return (
        runSession === sessionKey &&
        (r.status === 'running' || r.status === 'thinking' || r.status === 'tool_call')
      )
    })

    if (activeRun) {
      setStreaming(true, activeRun.status)
      const currentCount = useStreamStore.getState().liveEvents.length
      const newEvents = activeRun.events.slice(currentCount)
      for (const evt of newEvents) {
        pushEvent(evt)
      }
    }

    // Check for recently completed runs
    const justCompleted = agentRuns.find((r) => {
      const runSession = r.sessionKey ?? r.sessionId
      return (
        runSession === sessionKey &&
        r.status === 'complete' &&
        r.endedAt &&
        Date.now() - r.endedAt < 2000
      )
    })
    if (justCompleted) {
      setStreaming(false)
      void qc.invalidateQueries({ queryKey: ['session', sessionKey] })
      setTimeout(() => {
        useStreamStore.getState().clear()
      }, 500)
    }
  }, [sessionKey, agentRuns, qc, pushEvent, setStreaming])
}
