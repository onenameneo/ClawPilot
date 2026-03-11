import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { ChannelStatus } from '../types/openclaw'

// Gateway returns { channels: Record<string, obj>, channelOrder: string[], channelMeta: obj[], ... }
interface ChannelsResponse {
  ts: number
  channels: Record<string, { status?: string; error?: string }>
  channelOrder: string[]
  channelLabels: Record<string, string>
  channelMeta: Array<{ id?: string; type?: string; name?: string; status?: string }>
}

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: async () => {
      const raw = await api<ChannelsResponse>('/runtime/channels')

      // Normalize to ChannelStatus[]
      const list: ChannelStatus[] = raw.channelOrder.map(id => {
        const ch = raw.channels[id] ?? {}
        const label = raw.channelLabels[id] ?? id
        const meta = raw.channelMeta.find(m => m.id === id)
        return {
          id,
          name: meta?.name ?? label,
          type: meta?.type ?? 'unknown',
          status: (ch.status ?? meta?.status ?? 'unknown') as ChannelStatus['status'],
          error: ch.error,
        }
      })
      return list
    },
    refetchInterval: 15_000,
  })
}
