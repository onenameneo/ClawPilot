import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUsage } from '../hooks/useUsage'
import type { UsagePeriod } from '../types/openclaw'

const PERIODS: UsagePeriod[] = ['today', '7d', '30d']

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return n.toLocaleString()
}

function fmtCost(n: number): string {
  if (n === 0) return '$0'
  if (n < 0.01) return '<$0.01'
  return '$' + n.toFixed(2)
}

function fmtMs(ms: number): string {
  if (ms >= 60_000) return (ms / 60_000).toFixed(1) + 'min'
  if (ms >= 1_000) return (ms / 1_000).toFixed(1) + 's'
  return ms.toFixed(0) + 'ms'
}

export function Usage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<UsagePeriod>('7d')
  const { data, isLoading, error } = useUsage(period)

  return (
    <div className="page-wrap">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">{t('usage.title')}</h1>
          <p className="page-subtitle mt-1">{t('usage.subtitle')}</p>
        </div>
        <div className="flex gap-1 bg-white/60 rounded-xl p-1 border border-slate-200/60">
          {PERIODS.map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                period === p
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              {t(`usage.period.${p}`)}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-slate-500 text-sm">{t('usage.loading')}</p>}
      {error && (
        <p className="text-rose-500 text-sm">
          {t('usage.loadFailed', { message: error instanceof Error ? error.message : String(error) })}
        </p>
      )}

      {data && (
        <>
          {/* Summary metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.totalTokensLabel')}</div>
              <div className="text-2xl font-bold text-slate-900">{fmtTokens(data.totalTokens)}</div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.inputTokens')}</div>
              <div className="text-xl font-bold text-slate-700">{fmtTokens(data.totalInputTokens)}</div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.outputTokens')}</div>
              <div className="text-xl font-bold text-slate-700">{fmtTokens(data.totalOutputTokens)}</div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.cacheRead')}</div>
              <div className="text-xl font-bold text-slate-500">{fmtTokens(data.totalCacheReadTokens)}</div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.messages')}</div>
              <div className="text-2xl font-bold text-slate-900">{data.totalMessages.toLocaleString()}</div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.totalCost')}</div>
              <div className="text-2xl font-bold text-red-600">{fmtCost(data.totalCostUsd)}</div>
            </div>
          </div>

          {/* Latency stats */}
          {data.latency && (
            <div className="grid grid-cols-3 gap-4">
              <div className="metric-card">
                <div className="text-xs text-slate-500 mb-1">{t('usage.avgLatency')}</div>
                <div className="text-lg font-bold text-slate-800">{fmtMs(data.latency.avgMs)}</div>
              </div>
              <div className="metric-card">
                <div className="text-xs text-slate-500 mb-1">{t('usage.p95Latency')}</div>
                <div className="text-lg font-bold text-slate-800">{fmtMs(data.latency.p95Ms)}</div>
              </div>
              <div className="metric-card">
                <div className="text-xs text-slate-500 mb-1">{t('usage.totalRequests')}</div>
                <div className="text-lg font-bold text-slate-800">{data.latency.count.toLocaleString()}</div>
              </div>
            </div>
          )}

          {/* Daily usage table */}
          {data.byDay.length > 0 && (
            <div className="panel-card p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">{t('usage.dailyUsage')}</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-slate-500 border-b border-slate-100">
                      <th className="text-left py-2 font-medium">Date</th>
                      <th className="text-right py-2 font-medium">Tokens</th>
                      <th className="text-right py-2 font-medium">{t('usage.messages')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.toolCalls')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.errors')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.cost')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byDay.filter(d => d.tokens > 0 || d.messages > 0).map(day => (
                      <tr key={day.date} className="border-b border-slate-50">
                        <td className="py-2 font-mono text-xs">{day.date}</td>
                        <td className="py-2 text-right text-slate-600">{fmtTokens(day.tokens)}</td>
                        <td className="py-2 text-right text-slate-600">{day.messages}</td>
                        <td className="py-2 text-right text-slate-400">{day.toolCalls}</td>
                        <td className={`py-2 text-right ${day.errors > 0 ? 'text-rose-500 font-medium' : 'text-slate-300'}`}>
                          {day.errors}
                        </td>
                        <td className="py-2 text-right text-red-600 font-medium">{fmtCost(day.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Per-model breakdown */}
          {data.byModel.length > 0 && (
            <div className="panel-card p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">{t('usage.byModel')}</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-slate-500 border-b border-slate-100">
                      <th className="text-left py-2 font-medium">{t('usage.model')}</th>
                      <th className="text-left py-2 font-medium">{t('usage.provider')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.calls')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.in')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.out')}</th>
                      <th className="text-right py-2 font-medium">{t('usage.cache')}</th>
                      <th className="text-right py-2 font-medium">Tokens</th>
                      <th className="text-right py-2 font-medium">{t('usage.cost')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byModel.map(m => (
                      <tr key={`${m.provider}-${m.model}`} className="border-b border-slate-50">
                        <td className="py-2 font-mono text-xs truncate max-w-48">{m.model}</td>
                        <td className="py-2 text-slate-500 text-xs">{m.provider}</td>
                        <td className="py-2 text-right text-slate-600">{m.count}</td>
                        <td className="py-2 text-right text-slate-600">{fmtTokens(m.inputTokens)}</td>
                        <td className="py-2 text-right text-slate-600">{fmtTokens(m.outputTokens)}</td>
                        <td className="py-2 text-right text-slate-400 text-xs">
                          {fmtTokens(m.cacheReadTokens + m.cacheWriteTokens)}
                        </td>
                        <td className="py-2 text-right text-slate-700 font-medium">{fmtTokens(m.totalTokens)}</td>
                        <td className="py-2 text-right text-red-600 font-medium">{fmtCost(m.costUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
