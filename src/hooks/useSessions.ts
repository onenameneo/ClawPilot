import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Session, SessionTranscript, SessionMessage, ContentBlock } from '../types/openclaw'

// Gateway returns { sessions: [...], count, defaults, ... }
interface SessionsResponse {
  sessions: Array<{
    key: string
    sessionId?: string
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
    category?: Session['category']
  }>
  count: number
}

interface AgentSessionsResponse extends SessionsResponse {
  nextCursor?: string | null
  counts?: {
    chat?: number
    task?: number
    total?: number
  }
}

export type AgentSessionBucket = 'chat' | 'task'

export interface AgentSessionCounts {
  chat: number
  task: number
  total: number
}

interface AgentSessionsPage {
  items: Session[]
  nextCursor: string | null
  count: number
  counts: AgentSessionCounts
}

const TASK_HINT_RE = /(cron|schedule|scheduled|timer|heartbeat|job|task|workflow|automation|定时|任务|调度|计划)/i
const SYSTEM_HINT_RE = /(system|daemon|internal|infra|gateway|monitor|healthcheck)/i

function resolveAgentIdFromSessionKey(key: string): string | undefined {
  const trimmed = key.trim()
  if (!trimmed) return undefined

  if (trimmed.startsWith('agent:')) {
    const parts = trimmed.split(':')
    return parts.length >= 2 ? parts[1] : undefined
  }

  const firstColon = trimmed.indexOf(':')
  if (firstColon > 0) return trimmed.slice(0, firstColon)
  return undefined
}

function resolveSessionCategory(s: SessionsResponse['sessions'][number]): Session['category'] {
  if (s.category === 'chat' || s.category === 'task' || s.category === 'system') {
    return s.category
  }
  const signal = [
    s.kind,
    s.chatType,
    s.origin?.provider,
    s.origin?.surface,
    s.origin?.label,
    s.displayName,
    s.lastChannel,
    s.key,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' ')

  if (TASK_HINT_RE.test(signal)) return 'task'
  if (SYSTEM_HINT_RE.test(signal)) return 'system'
  return 'chat'
}

function mapSession(s: SessionsResponse['sessions'][number]): Session {
  return {
    id: s.sessionId ?? s.key,
    key: s.key,
    label: s.displayName ?? s.origin?.label ?? s.key,
    lastMessageAt: s.updatedAt ? new Date(s.updatedAt).toISOString() : undefined,
    agentId: resolveAgentIdFromSessionKey(s.key),
    category: resolveSessionCategory(s),
    kind: s.kind,
    chatType: s.chatType,
  }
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
      return raw.sessions.map(mapSession)
    },
    refetchInterval: 10_000,
  })
}

export function useAgentSessionsByBucket(
  agentId: string | undefined,
  bucket: AgentSessionBucket,
  limit = 50
) {
  return useInfiniteQuery({
    queryKey: ['sessions', 'agent', agentId, bucket, limit],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<AgentSessionsPage> => {
      const query = new URLSearchParams({
        bucket,
        limit: String(limit),
      })
      if (pageParam) query.set('cursor', pageParam)
      const raw = await api<AgentSessionsResponse>(`/runtime/agents/${agentId}/sessions?${query.toString()}`)
      return {
        items: raw.sessions.map(mapSession),
        nextCursor: raw.nextCursor ?? null,
        count: raw.count,
        counts: {
          chat: raw.counts?.chat ?? 0,
          task: raw.counts?.task ?? 0,
          total: raw.counts?.total ?? raw.count,
        },
      }
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!agentId,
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
