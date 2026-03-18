import { EventEmitter } from 'node:events'
import { GatewayWsClient, type GatewayEvent, type WsClientStatus } from './ws-adapter.js'
import { config } from '../config.js'

// Singleton gateway connection + event bus
let client: GatewayWsClient | null = null
const eventBus = new EventEmitter()
eventBus.setMaxListeners(100) // Support many SSE clients

let currentStatus: WsClientStatus = 'disconnected'
let cronPollTimer: ReturnType<typeof setInterval> | null = null
let cronSnapshotsInitialized = false

// Track last-known cron job states for change detection
export type CronSnapshot = { lastRunAt?: string; lastStatus?: string }
const cronSnapshots = new Map<string, CronSnapshot>()

type CronJobRecord = Record<string, unknown>

type CronCompletionEvent = {
  event: 'cron.completed'
  payload: {
    jobId: string
    name?: string
    agentId?: string
    command: unknown
    schedule: unknown
    status: string
    lastRunAt: string
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function resolveCronLastRunAt(job: CronJobRecord): string | undefined {
  const topLevel = asString(job.lastRunAt)
  if (topLevel) return topLevel

  const state = asRecord(job.state)
  const nestedIso = asString(state?.lastRunAt)
  if (nestedIso) return nestedIso

  const nestedMs = asNumber(state?.lastRunAtMs)
  return nestedMs ? new Date(nestedMs).toISOString() : undefined
}

function resolveCronLastStatus(job: CronJobRecord): string | undefined {
  const topLevel = asString(job.lastStatus)
  if (topLevel) return topLevel

  const state = asRecord(job.state)
  return asString(state?.lastStatus) ?? asString(state?.lastRunStatus)
}

function resolveCronCommand(job: CronJobRecord): string {
  const topLevel = asString(job.command)
  if (topLevel) return topLevel

  const payload = asRecord(job.payload)
  return asString(payload?.message) ?? asString(job.name) ?? ''
}

function resolveCronSchedule(job: CronJobRecord): string {
  const topLevel = asString(job.schedule)
  if (topLevel) return topLevel

  const schedule = asRecord(job.schedule)
  return asString(schedule?.expr) ?? JSON.stringify(job.schedule ?? '')
}

export function computeCronCompletionEvents(opts: {
  jobs: CronJobRecord[]
  previousSnapshots: Map<string, CronSnapshot>
  suppressInitialEvents: boolean
}): {
  events: CronCompletionEvent[]
  nextSnapshots: Map<string, CronSnapshot>
} {
  const { jobs, previousSnapshots, suppressInitialEvents } = opts
  const events: CronCompletionEvent[] = []
  const nextSnapshots = new Map(previousSnapshots)

  for (const job of jobs) {
    const id = String(job.id ?? '')
    if (!id) continue

    const lastRunAt = resolveCronLastRunAt(job)
    const lastStatus = resolveCronLastStatus(job)
    const prev = previousSnapshots.get(id)
    const hasNewCompletion = !!lastRunAt && lastRunAt !== prev?.lastRunAt

    if (hasNewCompletion && !suppressInitialEvents) {
      events.push({
        event: 'cron.completed',
        payload: {
          jobId: id,
          name: asString(job.name),
          agentId: asString(job.agentId),
          command: resolveCronCommand(job),
          schedule: resolveCronSchedule(job),
          status: lastStatus ?? 'ok',
          lastRunAt,
        },
      })
    }

    nextSnapshots.set(id, { lastRunAt, lastStatus })
  }

  return { events, nextSnapshots }
}

export function getGateway(): GatewayWsClient {
  if (!client) throw new Error('Gateway not initialized')
  return client
}

export function getGatewayStatus(): WsClientStatus {
  return currentStatus
}

export function getEventBus(): EventEmitter {
  return eventBus
}

function startCronPoller(): void {
  if (cronPollTimer) return
  const POLL_INTERVAL = 10_000 // 10s

  const poll = async () => {
    if (!client || currentStatus !== 'connected') return
    try {
      const result = await client.call<{ jobs?: Array<Record<string, unknown>> }>('cron.list')
      const jobs = Array.isArray(result?.jobs) ? result.jobs : Array.isArray(result) ? result as Array<Record<string, unknown>> : []

      const { events, nextSnapshots } = computeCronCompletionEvents({
        jobs,
        previousSnapshots: cronSnapshots,
        suppressInitialEvents: !cronSnapshotsInitialized,
      })

      for (const event of events) {
        eventBus.emit('gateway-event', event)
        console.log(`[cron-poller] Job ${event.payload.jobId} completed (${event.payload.status})`)
      }

      cronSnapshots.clear()
      for (const [id, snapshot] of nextSnapshots) {
        cronSnapshots.set(id, snapshot)
      }
      cronSnapshotsInitialized = true
    } catch {
      // Silently skip — gateway may be temporarily unavailable
    }
  }

  // Initial snapshot (no events emitted on first poll)
  void poll()
  cronPollTimer = setInterval(poll, POLL_INTERVAL)
  console.log('[cron-poller] Started polling every 10s')
}

function stopCronPoller(): void {
  if (cronPollTimer) {
    clearInterval(cronPollTimer)
    cronPollTimer = null
  }
  cronSnapshots.clear()
  cronSnapshotsInitialized = false
}

export function initGateway(): void {
  if (client) {
    client.disconnect()
  }

  if (!config.gatewayToken) {
    console.error('[gateway] No token found in ~/.openclaw/openclaw.json — cannot connect')
    return
  }

  console.log(`[gateway] Initializing connection to ${config.gatewayUrl}`)

  client = new GatewayWsClient(config.gatewayUrl, config.gatewayToken, {
    onStatusChange: (s) => {
      currentStatus = s
      eventBus.emit('gateway-status', s)
      console.log(`[gateway] Status: ${s}`)
      if (s === 'connected') startCronPoller()
      else stopCronPoller()
    },
  })

  // Bridge all gateway events to the event bus
  client.onEvent((evt: GatewayEvent) => {
    eventBus.emit('gateway-event', evt)
  })

  client.connect()
}

export function shutdownGateway(): void {
  stopCronPoller()
  client?.disconnect()
  client = null
}
