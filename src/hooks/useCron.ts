import { useQuery } from '@tanstack/react-query'
import { getWsClient } from '../lib/client'
import type { CronJob } from '../types/openclaw'

export function useCron() {
  return useQuery({
    queryKey: ['cron'],
    queryFn: async () => {
      const client = getWsClient()
      if (!client) throw new Error('Not connected — configure token in Settings')
      return client.call<CronJob[]>('cron.list')
    },
    refetchInterval: 60_000,
  })
}
