import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Session, SessionTranscript, SessionMessage, ContentBlock } from '../types/openclaw'
import { resolveSessionLabel } from './sessionLabel'

// Gateway sessions.list returns SessionsListResult
interface SessionsResponse {
  ts?: number
  path?: string
  count: number
  defaults?: {
    modelProvider?: string | null
    model?: string | null
    contextTokens?: number | null
  }
  sessions: Array<{
    key: string
    sessionId?: string
    agentId?: string
    displayName?: string
    derivedTitle?: string
    label?: string
    kind?: string
    chatType?: string
    updatedAt?: number | null
    model?: string
    modelProvider?: string
    inputTokens?: number
    outputTokens?: number
    totalTokens?: number
    origin?: { label?: string; provider?: string; surface?: string }
    lastChannel?: string
    channel?: string
    spawnedBy?: string
    thinkingLevel?: string
    fastMode?: boolean
    sendPolicy?: string
    category?: Session['category']
  }>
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
    label: resolveSessionLabel({
      key: s.key,
      displayName: s.displayName,
      derivedTitle: s.derivedTitle,
      label: s.label,
      origin: s.origin,
    }),
    lastMessageAt: s.updatedAt ? new Date(s.updatedAt).toISOString() : undefined,
    agentId: (s.agentId?.trim()) || resolveAgentIdFromSessionKey(s.key),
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
    provider?: string
    stopReason?: string
    toolName?: string
    toolCallId?: string
    isError?: boolean
    api?: string
    usage?: {
      input?: number
      output?: number
      totalTokens?: number
      cacheRead?: number
      cacheWrite?: number
      cost?: { total?: number }
    }
  }>
}

function estimateDataUrlBytes(dataUrl: string): number | undefined {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return undefined
  const payload = dataUrl.slice(comma + 1)
  if (!payload) return 0
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding)
}

function parseDataUrlAttachment(dataUrl: string): { mimeType?: string; sizeBytes?: number } {
  const m = dataUrl.match(/^data:([^;,]+)?(?:;base64)?,/i)
  const mimeType = m?.[1] ? m[1].trim().toLowerCase() : undefined
  const sizeBytes = estimateDataUrlBytes(dataUrl)
  return { mimeType, sizeBytes }
}

function isManagedUploadUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('data:')) return true
  if (trimmed.startsWith('/api/runtime/uploads/')) return true
  return /https?:\/\/[^)\s]+\/api\/runtime\/uploads\/[^)\s]+/i.test(trimmed)
}

function inferMimeFromName(name: string): string | undefined {
  const ext = name.split('.').pop()?.toLowerCase()
  if (!ext) return undefined
  if (['png'].includes(ext)) return 'image/png'
  if (['jpg', 'jpeg'].includes(ext)) return 'image/jpeg'
  if (['gif'].includes(ext)) return 'image/gif'
  if (['webp'].includes(ext)) return 'image/webp'
  if (['svg'].includes(ext)) return 'image/svg+xml'
  if (['txt', 'md', 'markdown'].includes(ext)) return 'text/plain'
  if (['pdf'].includes(ext)) return 'application/pdf'
  return undefined
}

function extractInlineAttachmentsFromText(text: string): { cleanedText: string; attachments: ContentBlock[] } {
  const attachments: ContentBlock[] = []
  let cleanedText = text

  const imageRe = /!\[([^\]]*)\]\(([^)]+)\)/gi
  cleanedText = cleanedText.replace(imageRe, (_, rawName: string, rawUrl: string) => {
    if (!isManagedUploadUrl(rawUrl)) return _
    const name = (rawName || 'Image').trim() || 'Image'
    const { mimeType: parsedMimeType, sizeBytes } = rawUrl.startsWith('data:')
      ? parseDataUrlAttachment(rawUrl)
      : { mimeType: inferMimeFromName(name), sizeBytes: undefined }
    attachments.push({
      type: 'attachment',
      kind: 'image',
      name,
      mimeType: parsedMimeType,
      sizeBytes,
      previewUrl: rawUrl,
    })
    return ''
  })

  const fileRe = /\[([^\]]+)\]\(([^)]+)\)/gi
  cleanedText = cleanedText.replace(fileRe, (_, rawName: string, rawUrl: string) => {
    if (!isManagedUploadUrl(rawUrl)) return _
    const name = (rawName || 'Attachment').trim() || 'Attachment'
    const { mimeType: parsedMimeType, sizeBytes } = rawUrl.startsWith('data:')
      ? parseDataUrlAttachment(rawUrl)
      : { mimeType: inferMimeFromName(name), sizeBytes: undefined }
    attachments.push({
      type: 'attachment',
      kind: 'file',
      name,
      mimeType: parsedMimeType,
      sizeBytes,
    })
    return ''
  })

  cleanedText = cleanedText
    .replace(/Attached previews:\s*$/gim, '')
    .replace(/Attached files:\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { cleanedText, attachments }
}

function normalizeContent(raw: Array<Record<string, unknown>>): ContentBlock[] {
  return raw.flatMap(block => {
    const t = block.type as string
    if (t === 'text') {
      const text = block.text as string
      if (typeof text !== 'string') return []
      const { cleanedText, attachments } = extractInlineAttachmentsFromText(text)
      const result: ContentBlock[] = []
      if (cleanedText) result.push({ type: 'text', text: cleanedText })
      result.push(...attachments)
      return result.length > 0 ? result : [{ type: 'text', text }]
    }
    if (t === 'thinking') return [{ type: 'thinking', thinking: block.thinking as string }]
    if (t === 'toolCall') return [{ type: 'toolCall', id: block.id as string, name: block.name as string, arguments: block.arguments }]
    if (t === 'attachment' || t === 'file' || t === 'image') {
      const kind = t === 'image' ? 'image' : 'file'
      return [{
        type: 'attachment',
        kind,
        name: (block.name as string) ?? 'Attachment',
        mimeType: block.mimeType as string | undefined,
        sizeBytes: block.sizeBytes as number | undefined,
        previewUrl: block.previewUrl as string | undefined,
      }]
    }
    // toolResult content blocks
    return [{ type: 'text', text: block.text as string ?? JSON.stringify(block) }]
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
        provider: m.provider,
        stopReason: m.stopReason,
        toolName: m.toolName,
        usage: m.usage,
      }))

      return { sessionId: raw.sessionId ?? sessionKey, messages } satisfies SessionTranscript
    },
    enabled: !!sessionKey,
    refetchInterval: 5_000,
  })
}
