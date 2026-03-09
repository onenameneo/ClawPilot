import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { ChannelStatus } from '../types/openclaw'

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected — configure gateway in Settings')
      return client.call<ChannelStatus[]>('channels.status')
    },
    refetchInterval: 15_000,
  })
}
