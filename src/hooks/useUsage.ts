import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { UsagePeriod } from '../types/openclaw'

// sessions.usage totals shape
interface CostUsageTotals {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  totalTokens: number
  totalCost: number
  inputCost: number
  outputCost: number
  cacheReadCost: number
  cacheWriteCost: number
  missingCostEntries: number
}

interface SessionsUsageAggregates {
  messages?: { total: number; user: number; assistant: number; toolCalls: number; errors: number }
  tools?: { totalCalls: number; uniqueTools: number; tools: Array<{ name: string; count: number }> }
  byModel?: Array<{ provider: string; model: string; count: number; totals: CostUsageTotals }>
  byProvider?: Array<{ provider: string; count: number; totals: CostUsageTotals }>
  byAgent?: Array<{ agentId: string; totals: CostUsageTotals }>
  latency?: { count: number; avgMs: number; minMs: number; maxMs: number; p95Ms: number }
  daily?: Array<{ date: string; tokens: number; cost: number; messages: number; toolCalls: number; errors: number }>
  modelDaily?: Array<{ date: string; provider: string; model: string; tokens: number; cost: number; count: number }>
}

interface SessionsUsageResult {
  updatedAt: number
  startDate: string
  endDate: string
  totals: CostUsageTotals
  aggregates: SessionsUsageAggregates
  sessions: Array<Record<string, unknown>>
}

interface CostDailyEntry extends CostUsageTotals {
  date: string
}

interface CostData {
  updatedAt: number
  days: number
  daily: CostDailyEntry[]
  totals: CostUsageTotals
}

interface EnhancedResponse {
  sessions: SessionsUsageResult | null
  cost: CostData | null
  period: string
  startDate: string
  endDate: string
}

export interface DailyUsage {
  date: string
  tokens: number
  cost: number
  messages: number
  toolCalls: number
  errors: number
}

export interface ModelUsage {
  provider: string
  model: string
  count: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  totalTokens: number
  costUsd: number
}

export interface AggregatedUsage {
  period: UsagePeriod
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheReadTokens: number
  totalCacheWriteTokens: number
  totalTokens: number
  totalCostUsd: number
  totalMessages: number
  totalToolCalls: number
  byDay: DailyUsage[]
  byModel: ModelUsage[]
  latency: { count: number; avgMs: number; p95Ms: number } | null
}

export function useUsage(period: UsagePeriod = '7d') {
  return useQuery({
    queryKey: ['usage', period],
    queryFn: async (): Promise<AggregatedUsage> => {
      const raw = await api<EnhancedResponse>(`/runtime/usage/enhanced?period=${period}`)

      const su = raw.sessions
      const cost = raw.cost

      // Primary: sessions.usage aggregates
      if (su?.totals) {
        const t = su.totals
        const agg = su.aggregates ?? {}

        return {
          period,
          totalInputTokens: t.input,
          totalOutputTokens: t.output,
          totalCacheReadTokens: t.cacheRead,
          totalCacheWriteTokens: t.cacheWrite,
          totalTokens: t.totalTokens,
          totalCostUsd: t.totalCost,
          totalMessages: agg.messages?.total ?? 0,
          totalToolCalls: agg.tools?.totalCalls ?? 0,
          byDay: (agg.daily ?? []).map(d => ({
            date: d.date,
            tokens: d.tokens,
            cost: d.cost,
            messages: d.messages,
            toolCalls: d.toolCalls,
            errors: d.errors,
          })),
          byModel: (agg.byModel ?? []).map(m => ({
            provider: m.provider,
            model: m.model,
            count: m.count,
            inputTokens: m.totals.input,
            outputTokens: m.totals.output,
            cacheReadTokens: m.totals.cacheRead,
            cacheWriteTokens: m.totals.cacheWrite,
            totalTokens: m.totals.totalTokens,
            costUsd: m.totals.totalCost,
          })),
          latency: agg.latency ? {
            count: agg.latency.count,
            avgMs: agg.latency.avgMs,
            p95Ms: agg.latency.p95Ms,
          } : null,
        }
      }

      // Fallback: usage.cost totals
      if (cost?.totals) {
        const t = cost.totals
        return {
          period,
          totalInputTokens: t.input,
          totalOutputTokens: t.output,
          totalCacheReadTokens: t.cacheRead,
          totalCacheWriteTokens: t.cacheWrite,
          totalTokens: t.totalTokens,
          totalCostUsd: t.totalCost,
          totalMessages: 0,
          totalToolCalls: 0,
          byDay: (cost.daily ?? []).filter(d => d.totalTokens > 0).map(d => ({
            date: d.date,
            tokens: d.totalTokens,
            cost: d.totalCost,
            messages: 0,
            toolCalls: 0,
            errors: 0,
          })),
          byModel: [],
          latency: null,
        }
      }

      return {
        period,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCacheReadTokens: 0,
        totalCacheWriteTokens: 0,
        totalTokens: 0,
        totalCostUsd: 0,
        totalMessages: 0,
        totalToolCalls: 0,
        byDay: [],
        byModel: [],
        latency: null,
      }
    },
    refetchInterval: 60_000,
  })
}
