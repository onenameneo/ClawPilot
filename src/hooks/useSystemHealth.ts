import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

interface HealthResponse {
  ok: boolean
  version?: string
  uptime?: number
  models?: { models?: Array<{ provider: string; model: string; available: boolean; error?: string }> }
  presence?: { clients?: Array<{ id: string; type: string; connectedAt?: string }> }
}

export function useSystemHealth() {
  return useQuery({
    queryKey: ['system-health'],
    queryFn: () => api<HealthResponse>('/runtime/health'),
    refetchInterval: 15_000,
  })
}
