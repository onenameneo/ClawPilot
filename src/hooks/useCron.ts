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
      const raw = await api<CronResponse>('/runtime/cron')
      return raw.jobs as CronJob[]
    },
    refetchInterval: 60_000,
  })
}
