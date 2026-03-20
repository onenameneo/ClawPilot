// src/types/openclaw.ts

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

// WebSocket RPC envelope
export interface WsRequest {
  type: 'req'
  id: string
  method: string
  params?: unknown
}

export interface WsResponse {
  type: 'res'
  id: string
  ok: boolean
  payload?: unknown
  error?: { code: string; message: string; details?: unknown }
}

export interface WsEvent {
  type: 'event'
  event: string
  payload?: unknown
  seq?: number
}

// Channel
export interface ChannelStatus {
  id: string
  name: string
  type: string
  status: 'connected' | 'disconnected' | 'error' | 'unknown'
  lastMessageAt?: string | undefined
  error?: string
}

// Session
export type SessionCategory = 'chat' | 'task' | 'system'

export interface Session {
  id: string
  key: string
  label?: string
  lastMessageAt?: string
  messageCount?: number
  agentId?: string
  category: SessionCategory
  kind?: string
  chatType?: string
}

// Content blocks from chat.history
export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'thinking'; thinking: string }
  | { type: 'toolCall'; id?: string; name: string; arguments: unknown }
  | { type: 'toolResult'; toolCallId?: string; content?: Array<{ type: string; text?: string }> }
  | {
    type: 'attachment'
    name: string
    mimeType?: string
    sizeBytes?: number
    kind?: 'image' | 'file'
    previewUrl?: string
  }

export interface ChatSendAttachment {
  name: string
  mimeType: string
  sizeBytes: number
  kind: 'image' | 'text' | 'binary'
  dataUrl?: string
  textContent?: string
}

export interface SessionMessage {
  id: string
  role: 'user' | 'assistant' | 'tool' | 'toolResult'
  content: ContentBlock[]
  timestamp?: number
  model?: string
  provider?: string
  stopReason?: string
  toolName?: string
  usage?: {
    input?: number
    output?: number
    totalTokens?: number
    cacheRead?: number
    cacheWrite?: number
    cost?: { total?: number }
  }
}

export interface SessionTranscript {
  sessionId: string
  messages: SessionMessage[]
}

// Agent run (streamed events)
export type AgentRunStatus = 'running' | 'thinking' | 'tool_call' | 'complete' | 'error'

export interface AgentRun {
  id: string
  agentId?: string
  sessionId?: string
  sessionKey?: string
  status: AgentRunStatus
  startedAt: number
  endedAt?: number
  inputTokens?: number
  outputTokens?: number
  events: AgentRunEvent[]
}

export type AgentRunEvent =
  | { type: 'thinking'; text: string; ts: number }
  | { type: 'tool_call'; toolName: string; args: unknown; ts: number }
  | { type: 'tool_result'; toolName: string; result: unknown; ts: number }
  | { type: 'text'; text: string; ts: number }
  | { type: 'error'; message: string; ts: number }

// Cron
export interface CronJob {
  id: string
  name?: string
  agentId?: string
  schedule: string
  command: string
  lastRunAt?: string
  lastStatus?: 'ok' | 'error'
  nextRunAt?: string
}

// Usage
export interface UsageDay {
  date: string
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export interface UsageSummary {
  totalInputTokens: number
  totalOutputTokens: number
  totalCostUsd: number
  byModel: Record<string, { inputTokens: number; outputTokens: number; costUsd: number }>
  byDay: UsageDay[]
}

// Health
export interface GatewayHealth {
  ok: boolean
  version?: string
  uptime?: number
}

// Agent (from workspace discovery)
export interface Agent {
  id: string
  name: string
  emoji?: string
  avatar?: string
  avatarUrl?: string
  workspace: string
  hasSOUL: boolean
  hasMemory: boolean
  hasSkills: boolean
}

export interface AgentDetail extends Agent {
  files: Record<string, string | null>
}

export interface SkillInfo {
  name: string
  description?: string
}

export interface MemoryLog {
  date: string
  path: string
}

// Enhanced Usage
export interface UsageCostBreakdown {
  provider: string
  displayName: string
  model?: string
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  costUsd: number
}

export type UsagePeriod = 'today' | '7d' | '30d'

export interface EnhancedUsageSummary {
  period: UsagePeriod
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheReadTokens: number
  totalCacheWriteTokens: number
  totalCostUsd: number
  byModel: Record<string, UsageCostBreakdown>
  byAgent: Record<string, { inputTokens: number; outputTokens: number; costUsd: number }>
  byDay: UsageDay[]
}

// System Health
export interface SystemHealth {
  ok: boolean
  version?: string
  uptime?: number
  models: ModelProviderStatus[]
  clients: ConnectedClient[]
}

export interface ModelProviderStatus {
  provider: string
  model: string
  available: boolean
  error?: string
}

export interface ConnectedClient {
  id: string
  type: string
  connectedAt?: string
}

// Config Management
export interface ConfigSchema {
  properties: Record<string, ConfigSchemaField>
  tags?: string[]
}

export interface ConfigSchemaField {
  type: 'string' | 'boolean' | 'number' | 'array' | 'object'
  description?: string
  default?: unknown
  enum?: string[]
  tag?: string
  ui?: { label?: string; hint?: string; group?: string }
}

// Agent CRUD
export interface AgentCreateParams {
  name: string
  workspace: string
  emoji?: string
  avatar?: string
}

// Skill Management
export interface SkillDetail {
  name: string
  description?: string
  version?: string
  enabled: boolean
  source: 'workspace' | 'shared' | 'installed'
}

export interface SkillsStatus {
  ok: boolean
  count: number
  bins: SkillDetail[]
}

// Approval Policy
export interface ApprovalPolicy {
  mode: string
  rules: ApprovalRule[]
}

export interface ApprovalRule {
  id: string
  pattern: string
  action: 'allow' | 'deny' | 'ask'
  description?: string
}

// Cron Run History
export interface CronRunRecord {
  id: string
  jobId: string
  startedAt: string
  endedAt?: string
  duration?: number
  status: 'ok' | 'error' | 'running'
  output?: string
  error?: string
}
