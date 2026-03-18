import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { ChannelStatus } from '../types/openclaw'

// Gateway channels.status response shape
interface ChannelAccountSnapshot {
  accountId: string
  name?: string
  enabled?: boolean
  configured?: boolean
  linked?: boolean
  running?: boolean
  connected?: boolean
  reconnectAttempts?: number
  lastError?: string
  lastConnectedAt?: number
  lastInboundAt?: number
  lastOutboundAt?: number
  busy?: boolean
  activeRuns?: number
  mode?: string
}

interface ChannelUiMetaEntry {
  id: string
  label: string
  detailLabel?: string
  systemImage?: string
}

interface ChannelsResponse {
  ts: number
  channelOrder: string[]
  channelLabels: Record<string, string>
  channelMeta: ChannelUiMetaEntry[]
  channels: Record<string, { configured?: boolean; [key: string]: unknown }>
  channelAccounts?: Record<string, ChannelAccountSnapshot[]>
  channelDefaultAccountId?: Record<string, string>
}

function resolveAccountStatus(accounts: ChannelAccountSnapshot[] | undefined): ChannelStatus['status'] {
  if (!accounts || accounts.length === 0) return 'disconnected'
  const hasConnected = accounts.some(a => a.connected)
  if (hasConnected) return 'connected'
  const hasError = accounts.some(a => a.lastError)
  if (hasError) return 'error'
  const hasEnabled = accounts.some(a => a.enabled !== false)
  if (!hasEnabled) return 'disconnected'
  return 'disconnected'
}

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: async () => {
      const raw = await api<ChannelsResponse>('/runtime/channels')

      const list: ChannelStatus[] = (raw.channelOrder ?? []).map(id => {
        const label = raw.channelLabels?.[id] ?? id
        const meta = Array.isArray(raw.channelMeta) ? raw.channelMeta.find(m => m.id === id) : undefined
        const accounts = raw.channelAccounts?.[id]
        const status = resolveAccountStatus(accounts)
        const errorAccount = accounts?.find(a => a.lastError)

        return {
          id,
          name: meta?.label ?? label,
          type: id,
          status,
          lastMessageAt: undefined,
          error: errorAccount?.lastError,
        }
      })
      return list
    },
    refetchInterval: 15_000,
  })
}
