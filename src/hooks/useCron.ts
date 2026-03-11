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

export function useCron() {
  return useQuery({
    queryKey: ['cron'],
    queryFn: async () => {
      const raw = await api<unknown>('/runtime/cron')
      const normalizeJobs = (items: unknown[]): CronJob[] =>
        items
          .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
          .map((item, index) => ({
            id: String(item.id ?? `job-${index}`),
            schedule: typeof item.schedule === 'string' ? item.schedule : JSON.stringify(item.schedule ?? ''),
            command: typeof item.command === 'string' ? item.command : JSON.stringify(item.command ?? ''),
            lastRunAt: typeof item.lastRunAt === 'string' ? item.lastRunAt : undefined,
            lastStatus: item.lastStatus === 'ok' || item.lastStatus === 'error' ? item.lastStatus : undefined,
            nextRunAt: typeof item.nextRunAt === 'string' ? item.nextRunAt : undefined,
          }))
      if (Array.isArray(raw)) {
        return normalizeJobs(raw)
      }
      if (raw && typeof raw === 'object') {
        const obj = raw as Partial<CronResponse> & { jobs?: unknown; cron?: unknown }
        if (Array.isArray(obj.jobs)) return normalizeJobs(obj.jobs)
        if (obj.jobs && typeof obj.jobs === 'object') return normalizeJobs(Object.values(obj.jobs))
        if (Array.isArray(obj.cron)) return normalizeJobs(obj.cron)
      }
      return []
    },
    refetchInterval: 60_000,
  })
}
