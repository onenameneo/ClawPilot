import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

interface CronRunRecord {
  id: string
  startedAt: string
  endedAt?: string
  duration?: number
  status: 'ok' | 'error' | 'running'
  output?: string
  error?: string
}

export function useCronRuns(jobId: string | null) {
  return useQuery({
    queryKey: ['cron-runs', jobId],
    queryFn: () => api<{ runs: CronRunRecord[] }>(`/runtime/cron/${jobId}/runs`),
    enabled: !!jobId,
    refetchInterval: 30_000,
  })
}
