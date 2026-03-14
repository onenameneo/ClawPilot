import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { UsagePeriod } from '../types/openclaw'

interface CostDailyEntry {
  date: string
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
}

interface CostTotals {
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
}

interface CostData {
  updatedAt: number
  days: number
  daily: CostDailyEntry[]
  totals: CostTotals
}

interface UsageProvider {
  provider: string
  displayName: string
  windows: Array<{
    inputTokens?: number
    outputTokens?: number
    cacheReadTokens?: number
    cacheWriteTokens?: number
    costUsd?: number
  }>
  error?: string
}

interface UsageResponse {
  updatedAt: number
  providers?: UsageProvider[]
  cost?: CostData | null
  period: string
}

export interface AggregatedUsage {
  period: UsagePeriod
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheReadTokens: number
  totalCacheWriteTokens: number
  totalCostUsd: number
  byDay: CostDailyEntry[]
  byModel: Record<string, {
    provider: string
    inputTokens: number
    outputTokens: number
    cacheReadTokens: number
    cacheWriteTokens: number
    costUsd: number
  }>
}

export function useUsage(period: UsagePeriod = '7d') {
  return useQuery({
    queryKey: ['usage', period],
    queryFn: async (): Promise<AggregatedUsage> => {
      const raw = await api<UsageResponse>(`/runtime/usage/enhanced?period=${period}`)

      const cost = raw.cost
      const byModel: AggregatedUsage['byModel'] = {}

      // Primary source: cost.totals from usage.cost gateway call
      if (cost?.totals) {
        const t = cost.totals
        // Build byModel from providers if available
        for (const p of raw.providers ?? []) {
          let pInput = 0, pOutput = 0, pCacheRead = 0, pCacheWrite = 0, pCost = 0
          for (const w of p.windows) {
            pInput += w.inputTokens ?? 0
            pOutput += w.outputTokens ?? 0
            pCacheRead += w.cacheReadTokens ?? 0
            pCacheWrite += w.cacheWriteTokens ?? 0
            pCost += w.costUsd ?? 0
          }
          if (pInput > 0 || pOutput > 0) {
            byModel[p.displayName ?? p.provider] = {
              provider: p.provider,
              inputTokens: pInput, outputTokens: pOutput,
              cacheReadTokens: pCacheRead, cacheWriteTokens: pCacheWrite,
              costUsd: pCost,
            }
          }
        }

        return {
          period,
          totalInputTokens: t.input,
          totalOutputTokens: t.output,
          totalCacheReadTokens: t.cacheRead,
          totalCacheWriteTokens: t.cacheWrite,
          totalCostUsd: t.totalCost,
          byDay: cost.daily ?? [],
          byModel,
        }
      }

      // Fallback: aggregate from providers windows
      let totalInput = 0, totalOutput = 0, totalCacheRead = 0, totalCacheWrite = 0, totalCost = 0
      for (const p of raw.providers ?? []) {
        let pInput = 0, pOutput = 0, pCacheRead = 0, pCacheWrite = 0, pCost = 0
        for (const w of p.windows) {
          pInput += w.inputTokens ?? 0
          pOutput += w.outputTokens ?? 0
          pCacheRead += w.cacheReadTokens ?? 0
          pCacheWrite += w.cacheWriteTokens ?? 0
          pCost += w.costUsd ?? 0
        }
        totalInput += pInput; totalOutput += pOutput
        totalCacheRead += pCacheRead; totalCacheWrite += pCacheWrite
        totalCost += pCost
        if (pInput > 0 || pOutput > 0) {
          byModel[p.displayName ?? p.provider] = {
            provider: p.provider,
            inputTokens: pInput, outputTokens: pOutput,
            cacheReadTokens: pCacheRead, cacheWriteTokens: pCacheWrite,
            costUsd: pCost,
          }
        }
      }

      return {
        period,
        totalInputTokens: totalInput, totalOutputTokens: totalOutput,
        totalCacheReadTokens: totalCacheRead, totalCacheWriteTokens: totalCacheWrite,
        totalCostUsd: totalCost,
        byDay: [],
        byModel,
      }
    },
    refetchInterval: 60_000,
  })
}
