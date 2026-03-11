import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Session, SessionTranscript, SessionMessage, ContentBlock } from '../types/openclaw'

// Gateway returns { sessions: [...], count, defaults, ... }
interface SessionsResponse {
  sessions: Array<{
    key: string
    sessionId: string
    displayName?: string
    kind?: string
    chatType?: string
    updatedAt?: number
    model?: string
    modelProvider?: string
    inputTokens?: number
    outputTokens?: number
    origin?: { label?: string; provider?: string; surface?: string }
    lastChannel?: string
  }>
  count: number
}

// Gateway chat.history response
interface ChatHistoryResponse {
  sessionKey: string
  sessionId: string
  messages: Array<{
    role: string
    content: Array<Record<string, unknown>>
    timestamp?: number
    model?: string
    stopReason?: string
  }>
}

function normalizeContent(raw: Array<Record<string, unknown>>): ContentBlock[] {
  return raw.map(block => {
    const t = block.type as string
    if (t === 'text') return { type: 'text', text: block.text as string }
    if (t === 'thinking') return { type: 'thinking', thinking: block.thinking as string }
    if (t === 'toolCall') return { type: 'toolCall', id: block.id as string, name: block.name as string, arguments: block.arguments }
    // toolResult content blocks
    return { type: 'text', text: block.text as string ?? JSON.stringify(block) }
  })
}

export function useSessions() {
  return useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const raw = await api<SessionsResponse>('/runtime/sessions')

      return raw.sessions.map((s): Session => ({
        id: s.sessionId ?? s.key,
        key: s.key,
        label: s.displayName ?? s.origin?.label ?? s.key,
        lastMessageAt: s.updatedAt ? new Date(s.updatedAt).toISOString() : undefined,
        agentId: s.key.split(':')[1],
      }))
    },
    refetchInterval: 10_000,
  })
}

export function useSessionTranscript(sessionKey: string | null) {
  return useQuery({
    queryKey: ['session', sessionKey],
    queryFn: async () => {
      if (!sessionKey) throw new Error('No session key')
      const raw = await api<ChatHistoryResponse>(`/runtime/transcript/${encodeURIComponent(sessionKey)}`)

      const messages: SessionMessage[] = raw.messages.map((m, i) => ({
        id: `${sessionKey}-${i}`,
        role: m.role as SessionMessage['role'],
        content: normalizeContent(m.content),
        timestamp: m.timestamp,
        model: m.model,
        stopReason: m.stopReason,
      }))

      return { sessionId: raw.sessionId ?? sessionKey, messages } satisfies SessionTranscript
    },
    enabled: !!sessionKey,
    refetchInterval: 5_000,
  })
}
