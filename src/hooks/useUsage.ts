import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { UsageSummary } from '../types/openclaw'

export function useUsage() {
  return useQuery({
    queryKey: ['usage'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected — configure gateway in Settings')
      // Try usage.status first; fall back to usage.cost for richer data
      // The actual shape depends on the openclaw API — we accept what we get
      const result = await client.call<Partial<UsageSummary>>('usage.status')
      return result
    },
    refetchInterval: 60_000,
  })
}
