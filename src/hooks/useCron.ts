import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { CronJob } from '../types/openclaw'

export function useCron() {
  return useQuery({
    queryKey: ['cron'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected — configure gateway in Settings')
      return client.call<CronJob[]>('cron.list')
    },
    refetchInterval: 60_000,
  })
}
