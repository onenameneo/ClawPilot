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
  lastMessageAt?: string
  error?: string
}

// Session
export interface Session {
  id: string
  label?: string
  lastMessageAt?: string
  messageCount?: number
  agentId?: string
}

export interface SessionMessage {
  id: string
  role: 'user' | 'assistant' | 'tool'
  content: string
  createdAt?: string
  toolName?: string
  toolArgs?: unknown
  toolResult?: unknown
}

export interface SessionTranscript {
  sessionId: string
  messages: SessionMessage[]
}

// Agent run (streamed events)
export type AgentRunStatus = 'running' | 'thinking' | 'tool_call' | 'complete' | 'error'

export interface AgentRun {
  id: string
  sessionId?: string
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
