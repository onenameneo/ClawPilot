import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { Session, SessionTranscript } from '../types/openclaw'

export function useSessions() {
  return useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected — configure gateway in Settings')
      return client.call<Session[]>('sessions.list')
    },
    refetchInterval: 10_000,
  })
}

export function useSessionTranscript(sessionId: string | null) {
  return useQuery({
    queryKey: ['session', sessionId],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client || !sessionId) throw new Error('Not connected')
      return client.call<SessionTranscript>('sessions.preview', { sessionId })
    },
    enabled: !!sessionId,
    refetchInterval: 5_000,
  })
}
