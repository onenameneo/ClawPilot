import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { UsageSummary } from '../types/openclaw'

interface UsageResponse {
  updatedAt: number
  providers: Array<{
    provider: string
    displayName: string
    windows: Array<{
      inputTokens?: number
      outputTokens?: number
      costUsd?: number
    }>
    error?: string
  }>
}

export function useUsage() {
  return useQuery({
    queryKey: ['usage'],
    queryFn: async () => {
      const raw = await api<UsageResponse>('/runtime/usage')

      // Aggregate across providers
      let totalInput = 0, totalOutput = 0, totalCost = 0
      const byModel: UsageSummary['byModel'] = {}
      for (const p of raw.providers) {
        let pInput = 0, pOutput = 0, pCost = 0
        for (const w of p.windows) {
          pInput += w.inputTokens ?? 0
          pOutput += w.outputTokens ?? 0
          pCost += w.costUsd ?? 0
        }
        totalInput += pInput
        totalOutput += pOutput
        totalCost += pCost
        byModel[p.displayName ?? p.provider] = {
          inputTokens: pInput,
          outputTokens: pOutput,
          costUsd: pCost,
        }
      }
      return {
        totalInputTokens: totalInput,
        totalOutputTokens: totalOutput,
        totalCostUsd: totalCost,
        byModel,
        byDay: [],
      } satisfies UsageSummary
    },
    refetchInterval: 60_000,
  })
}
