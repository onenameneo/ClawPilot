import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { CronJob } from '../types/openclaw'

interface CronResponse {
  jobs: Array<{
    id: string
    schedule: string
    command: string
    lastRunAt?: string
    lastStatus?: 'ok' | 'error'
    nextRunAt?: string
  }>
  total: number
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

function resolveSchedule(item: Record<string, unknown>): string {
  const topLevel = asString(item.schedule)
  if (topLevel) return topLevel

  const schedule = asRecord(item.schedule)
  return asString(schedule?.expr) ?? JSON.stringify(item.schedule ?? '')
}

function resolveCommand(item: Record<string, unknown>): string {
  const topLevel = asString(item.command)
  if (topLevel) return topLevel

  const payload = asRecord(item.payload)
  return asString(payload?.message) ?? asString(item.name) ?? JSON.stringify(item.command ?? '')
}

function resolveLastRunAt(item: Record<string, unknown>): string | undefined {
  const topLevel = asString(item.lastRunAt)
  if (topLevel) return topLevel

  const state = asRecord(item.state)
  const nestedIso = asString(state?.lastRunAt)
  if (nestedIso) return nestedIso

  const nestedMs = asNumber(state?.lastRunAtMs)
  return nestedMs ? new Date(nestedMs).toISOString() : undefined
}

function resolveLastStatus(item: Record<string, unknown>): 'ok' | 'error' | undefined {
  const topLevel = item.lastStatus
  if (topLevel === 'ok' || topLevel === 'error') return topLevel

  const state = asRecord(item.state)
  return state?.lastStatus === 'ok' || state?.lastStatus === 'error'
    ? state.lastStatus
    : state?.lastRunStatus === 'ok' || state?.lastRunStatus === 'error'
      ? state.lastRunStatus
      : undefined
}

function resolveNextRunAt(item: Record<string, unknown>): string | undefined {
  const topLevel = asString(item.nextRunAt)
  if (topLevel) return topLevel

  const state = asRecord(item.state)
  const nestedIso = asString(state?.nextRunAt)
  if (nestedIso) return nestedIso

  const nestedMs = asNumber(state?.nextRunAtMs)
  return nestedMs ? new Date(nestedMs).toISOString() : undefined
}

export function normalizeCronJobs(items: unknown[]): CronJob[] {
  return items
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item, index) => ({
      id: String(item.id ?? `job-${index}`),
      name: asString(item.name),
      agentId: asString(item.agentId),
      schedule: resolveSchedule(item),
      command: resolveCommand(item),
      lastRunAt: resolveLastRunAt(item),
      lastStatus: resolveLastStatus(item),
      nextRunAt: resolveNextRunAt(item),
    }))
}

export function useCron() {
  return useQuery({
    queryKey: ['cron'],
    queryFn: async () => {
      const raw = await api<unknown>('/runtime/cron')
      if (Array.isArray(raw)) {
        return normalizeCronJobs(raw)
      }
      if (raw && typeof raw === 'object') {
        const obj = raw as Partial<CronResponse> & { jobs?: unknown; cron?: unknown }
        if (Array.isArray(obj.jobs)) return normalizeCronJobs(obj.jobs)
        if (obj.jobs && typeof obj.jobs === 'object') return normalizeCronJobs(Object.values(obj.jobs))
        if (Array.isArray(obj.cron)) return normalizeCronJobs(obj.cron)
      }
      return []
    },
    refetchInterval: 60_000,
  })
}
