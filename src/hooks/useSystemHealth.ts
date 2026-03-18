import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

// health RPC returns HealthSummary
interface HealthResponse {
  ok: boolean
  ts?: number
  durationMs?: number
  heartbeatSeconds?: number
  defaultAgentId?: string
  agents?: Array<{
    agentId: string
    name?: string
    isDefault?: boolean
    heartbeat?: { nextRunAt?: number; intervalSeconds?: number }
    sessions?: { path: string; count: number }
  }>
  sessions?: {
    path: string
    count: number
    recent?: Array<{ key: string; updatedAt: number | null; age: number | null }>
  }
  channels?: Record<string, unknown>
  channelOrder?: string[]
  channelLabels?: Record<string, string>
  // Merged from models.list call in our backend
  models?: {
    models?: Array<{ provider: string; model: string; id?: string; available?: boolean; error?: string }>
    [key: string]: unknown
  }
  // Merged from system-presence call in our backend
  presence?: {
    clients?: Array<{ id: string; type: string; connectedAt?: string; [key: string]: unknown }>
    [key: string]: unknown
  }
}

export function useSystemHealth() {
  return useQuery({
    queryKey: ['system-health'],
    queryFn: () => api<HealthResponse>('/runtime/health'),
    refetchInterval: 15_000,
  })
}
