import { useQuery } from '@tanstack/react-query'
import { getWsClient } from '../lib/client'
import type { ChannelStatus } from '../types/openclaw'

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: async () => {
      const client = getWsClient()
      if (!client) throw new Error('Not connected — configure token in Settings')
      return client.call<ChannelStatus[]>('channels.status')
    },
    refetchInterval: 15_000,
  })
}
