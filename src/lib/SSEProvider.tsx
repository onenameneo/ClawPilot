import { useEffect, useRef } from 'react'
import { useGatewayStore } from '../store'
import { useToast } from './toast'
import type { AgentRun } from '../types/openclaw'
import { useCron } from '../hooks/useCron'
import {
  computeCronNotificationEvents,
  formatCronNotificationBody,
  type CronNotificationSnapshot,
} from './cronNotifications'

type JsonRecord = Record<string, unknown>

function parseRecord(raw: string): JsonRecord | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as JsonRecord
  } catch {
    return null
  }
}

function asRecord(value: unknown): JsonRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as JsonRecord
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function resolveSessionRef(payload: JsonRecord): string | undefined {
  return asString(payload.sessionKey) ?? asString(payload.sessionId)
}

function extractMessageText(message: unknown): string {
  const msg = asRecord(message)
  const content = msg?.content
  if (!Array.isArray(content)) return ''
  const textParts: string[] = []
  for (const block of content) {
    const item = asRecord(block)
    if (!item) continue
    if (item.type === 'text' && typeof item.text === 'string') {
      textParts.push(item.text)
      continue
    }
    if (typeof item.text === 'string') {
      textParts.push(item.text)
    }
  }
  return textParts.join('')
}

function computeDeltaText(previous: string, next: string): string {
  if (!next) return ''
  if (!previous) return next
  if (next.startsWith(previous)) return next.slice(previous.length)
  if (previous.startsWith(next)) return ''
  const maxOverlap = Math.min(previous.length, next.length)
  for (let overlap = maxOverlap; overlap > 0; overlap -= 1) {
    if (previous.slice(-overlap) === next.slice(0, overlap)) {
      return next.slice(overlap)
    }
  }
  return next
}

function resolveUsage(payload: JsonRecord): { inputTokens?: number; outputTokens?: number } {
  const messageUsage = asRecord(asRecord(payload.message)?.usage)
  const usage = asRecord(payload.usage) ?? messageUsage
  if (!usage) return {}
  const inputTokens =
    asNumber(usage.inputTokens) ??
    asNumber(usage.input) ??
    asNumber(usage.promptTokens)
  const outputTokens =
    asNumber(usage.outputTokens) ??
    asNumber(usage.output) ??
    asNumber(usage.completionTokens)
  return { inputTokens, outputTokens }
}

function resolveToolName(data: JsonRecord): string {
  return (
    asString(data.name) ??
    asString(data.toolName) ??
    asString(data.tool) ??
    'tool'
  )
}

/**
 * SSEProvider replaces GatewayProvider.
 * Connects to the backend SSE stream and dispatches events to the Zustand store.
 */
export function SSEProvider({ children }: { children: React.ReactNode }) {
  const { setConnectionStatus, upsertAgentRun } = useGatewayStore()
  const { data: cronJobs = [], isFetched: cronJobsFetched } = useCron()
  const { toast } = useToast()
  const toastRef = useRef(toast)
  const esRef = useRef<EventSource | null>(null)
  const streamedTextByRun = useRef<Map<string, string>>(new Map())
  const cronSnapshotsRef = useRef<Map<string, CronNotificationSnapshot>>(new Map())
  const cronSnapshotsInitializedRef = useRef(false)
  const notifiedCronRunsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  useEffect(() => {
    const streamedTextStore = streamedTextByRun.current
    // Request browser notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }

    const notifyCronCompletion = (opts: {
      name?: string
      agentId?: string
      command?: string
      jobId?: string
      status?: string
      lastRunAt?: string
    }) => {
      const status = opts.status?.trim()
      const runKey = opts.jobId && opts.lastRunAt ? `${opts.jobId}:${opts.lastRunAt}` : null
      if (runKey) {
        if (notifiedCronRunsRef.current.has(runKey)) return
        notifiedCronRunsRef.current.add(runKey)
      }
      const body = formatCronNotificationBody({
        name: opts.name,
        agentId: opts.agentId,
        command: opts.command?.trim() || opts.jobId?.trim() || '定时任务',
        lastRunAt: opts.lastRunAt,
      })
      const isError = status === 'error' || status === 'failed'
      const title = isError ? '定时任务执行失败' : '定时任务执行完成'
      toastRef.current({
        title,
        description: body,
        variant: isError ? 'error' : 'success',
      })
      notify(title, body)
    }

    const notify = (title: string, body?: string) => {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '/favicon.ico' })
      }
    }

    const es = new EventSource('/api/runtime/stream')
    esRef.current = es

    const resolveRun = (runId: string, sessionRef?: string): AgentRun => {
      const store = useGatewayStore.getState()
      const existing = store.agentRuns.find(r => r.id === runId)
      if (existing) {
        return {
          ...existing,
          sessionId: existing.sessionId ?? sessionRef,
          sessionKey: existing.sessionKey ?? sessionRef,
          events: [...existing.events],
        }
      }
      return {
        id: runId,
        sessionId: sessionRef,
        sessionKey: sessionRef,
        status: 'running',
        startedAt: Date.now(),
        events: [],
      }
    }

    const onGatewayStatus = (e: MessageEvent) => {
      const data = parseRecord(e.data)
      const status = data ? asString(data.status) : undefined
      if (!status) return
      setConnectionStatus(status as 'connected' | 'disconnected' | 'error')
    }

    // Backward compatibility for older gateways that emit split agent.* events.
    const makeLegacyAgentHandler = (eventType: string) => (e: MessageEvent) => {
      const payload = parseRecord(e.data)
      const runId = payload ? asString(payload.runId) : undefined
      if (!payload || !runId) return
      const sessionRef = resolveSessionRef(payload)
      const updated = resolveRun(runId, sessionRef)

      if (eventType === 'agent.thinking') {
        updated.status = 'thinking'
        const text = asString(payload.text)
        if (text) updated.events.push({ type: 'thinking', text, ts: Date.now() })
      } else if (eventType === 'agent.tool_call') {
        updated.status = 'tool_call'
        updated.events.push({
          type: 'tool_call',
          toolName: asString(payload.toolName) ?? 'tool',
          args: payload.args,
          ts: Date.now(),
        })
      } else if (eventType === 'agent.tool_result') {
        updated.events.push({
          type: 'tool_result',
          toolName: asString(payload.toolName) ?? 'tool',
          result: payload.result,
          ts: Date.now(),
        })
      } else if (eventType === 'agent.text') {
        const text = asString(payload.text)
        if (text) updated.events.push({ type: 'text', text, ts: Date.now() })
      } else if (eventType === 'agent.complete') {
        updated.status = 'complete'
        updated.endedAt = Date.now()
        const usage = resolveUsage(payload)
        updated.inputTokens = usage.inputTokens
        updated.outputTokens = usage.outputTokens
      } else if (eventType === 'agent.error') {
        updated.status = 'error'
        updated.endedAt = Date.now()
        updated.events.push({
          type: 'error',
          message: asString(payload.message) ?? 'agent error',
          ts: Date.now(),
        })
      }

      upsertAgentRun(updated)
      if (updated.status === 'complete' || updated.status === 'error') {
        streamedTextByRun.current.delete(runId)
      }
    }

    // Current OpenClaw shape: a single "agent" event with stream/data payload.
    const onAgent = (e: MessageEvent) => {
      const payload = parseRecord(e.data)
      const runId = payload ? asString(payload.runId) : undefined
      if (!payload || !runId) return

      const stream = asString(payload.stream)
      const data = asRecord(payload.data) ?? {}
      const sessionRef = resolveSessionRef(payload)
      const updated = resolveRun(runId, sessionRef)
      let touched = false

      if (stream === 'thinking') {
        const thinking = asString(data.text)
        if (thinking) {
          updated.status = 'thinking'
          updated.events.push({ type: 'thinking', text: thinking, ts: Date.now() })
          touched = true
        }
      } else if (stream === 'tool') {
        const phase = asString(data.phase)
        const toolName = resolveToolName(data)
        if (phase === 'start') {
          updated.status = 'tool_call'
          updated.events.push({
            type: 'tool_call',
            toolName,
            args: data.args ?? data.arguments ?? data.input,
            ts: Date.now(),
          })
          touched = true
        } else if (phase === 'result' || phase === 'update') {
          updated.events.push({
            type: 'tool_result',
            toolName,
            result: data.result ?? data.partialResult,
            ts: Date.now(),
          })
          touched = true
        } else if (phase === 'error') {
          updated.status = 'error'
          updated.endedAt = Date.now()
          updated.events.push({
            type: 'error',
            message: asString(data.error) ?? asString(data.message) ?? 'tool error',
            ts: Date.now(),
          })
          touched = true
        }
      } else if (stream === 'lifecycle') {
        const phase = asString(data.phase)
        if (phase === 'start') {
          updated.status = 'running'
          touched = true
        } else if (phase === 'end') {
          updated.status = 'complete'
          updated.endedAt = Date.now()
          const usage = resolveUsage(payload)
          updated.inputTokens = usage.inputTokens
          updated.outputTokens = usage.outputTokens
          touched = true
        } else if (phase === 'error') {
          updated.status = 'error'
          updated.endedAt = Date.now()
          updated.events.push({
            type: 'error',
            message: asString(data.error) ?? asString(data.message) ?? 'agent run failed',
            ts: Date.now(),
          })
          touched = true
        }
      } else if (stream === 'error') {
        updated.status = 'error'
        updated.endedAt = Date.now()
        updated.events.push({
          type: 'error',
          message: asString(data.message) ?? asString(data.error) ?? 'agent error',
          ts: Date.now(),
        })
        touched = true
      }

      if (!touched) return
      upsertAgentRun(updated)
      if (updated.status === 'complete' || updated.status === 'error') {
        streamedTextByRun.current.delete(runId)
      }
    }

    // Current OpenClaw shape: "chat" events for assistant text delta/final/error.
    const onChat = (e: MessageEvent) => {
      const payload = parseRecord(e.data)
      const runId = payload ? asString(payload.runId) : undefined
      const state = payload ? asString(payload.state) : undefined
      if (!payload || !runId || !state) return

      const sessionRef = resolveSessionRef(payload)
      const updated = resolveRun(runId, sessionRef)
      const now = Date.now()
      let touched = false

      if (state === 'delta' || state === 'final') {
        const nextFullText = extractMessageText(payload.message)
        if (nextFullText) {
          const previousText = streamedTextByRun.current.get(runId) ?? ''
          const delta = computeDeltaText(previousText, nextFullText)
          streamedTextByRun.current.set(runId, nextFullText)
          if (delta) {
            updated.events.push({ type: 'text', text: delta, ts: now })
            touched = true
          }
        }

        if (state === 'delta') {
          if (updated.status !== 'tool_call') {
            updated.status = 'running'
          }
          touched = true
        } else {
          updated.status = 'complete'
          updated.endedAt = now
          const usage = resolveUsage(payload)
          updated.inputTokens = usage.inputTokens
          updated.outputTokens = usage.outputTokens
          touched = true
        }
      } else if (state === 'error') {
        updated.status = 'error'
        updated.endedAt = now
        updated.events.push({
          type: 'error',
          message: asString(payload.errorMessage) ?? 'chat stream error',
          ts: now,
        })
        touched = true
      } else if (state === 'aborted') {
        updated.status = 'complete'
        updated.endedAt = now
        touched = true
      }

      if (!touched) return
      upsertAgentRun(updated)
      if (updated.status === 'complete' || updated.status === 'error') {
        streamedTextByRun.current.delete(runId)
      }
    }

    es.addEventListener('gateway.status', onGatewayStatus)

    const legacyAgentEvents = [
      'agent.thinking',
      'agent.tool_call',
      'agent.tool_result',
      'agent.text',
      'agent.complete',
      'agent.error',
    ]
    const legacyListeners = legacyAgentEvents.map((eventType) => ({
      eventType,
      handler: makeLegacyAgentHandler(eventType),
    }))
    for (const { eventType, handler } of legacyListeners) {
      es.addEventListener(eventType, handler)
    }

    es.addEventListener('agent', onAgent)
    es.addEventListener('chat', onChat)

    // Cron job completion events (synthesized by backend poller)
    const onCronCompleted = (e: MessageEvent) => {
      const data = parseRecord(e.data)
      if (!data) return
      notifyCronCompletion({
        name: asString(data.name),
        agentId: asString(data.agentId),
        command: asString(data.command),
        jobId: asString(data.jobId),
        status: asString(data.status),
        lastRunAt: asString(data.lastRunAt),
      })
    }

    es.addEventListener('cron.completed', onCronCompleted)

    es.onerror = () => {
      setConnectionStatus('error')
      // EventSource auto-reconnects
    }

    es.onopen = () => {
      // Status will come from the gateway.status event
    }

    return () => {
      es.removeEventListener('gateway.status', onGatewayStatus)
      for (const { eventType, handler } of legacyListeners) {
        es.removeEventListener(eventType, handler)
      }
      es.removeEventListener('agent', onAgent)
      es.removeEventListener('chat', onChat)
      es.removeEventListener('cron.completed', onCronCompleted)
      es.close()
      esRef.current = null
      streamedTextStore.clear()
    }
  }, [setConnectionStatus, upsertAgentRun])

  useEffect(() => {
    if (!cronJobsFetched) return

    const { events, nextSnapshots } = computeCronNotificationEvents({
      jobs: cronJobs,
      previousSnapshots: cronSnapshotsRef.current,
      suppressInitialEvents: !cronSnapshotsInitializedRef.current,
    })

    cronSnapshotsRef.current = nextSnapshots
    cronSnapshotsInitializedRef.current = true

    for (const event of events) {
      const runKey = `${event.jobId}:${event.lastRunAt}`
      if (notifiedCronRunsRef.current.has(runKey)) continue
      notifiedCronRunsRef.current.add(runKey)

      const isError = event.status === 'error' || event.status === 'failed'
      const title = isError ? '定时任务执行失败' : '定时任务执行完成'
      const body = formatCronNotificationBody(event)
      toast({
        title,
        description: body,
        variant: isError ? 'error' : 'success',
      })
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '/favicon.ico' })
      }
    }
  }, [cronJobs, cronJobsFetched, toast])

  return <>{children}</>
}
