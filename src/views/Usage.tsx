import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useTranslation } from 'react-i18next'
import { useUsage } from '../hooks/useUsage'

export function Usage() {
  const { t } = useTranslation()
  const { data, isLoading, error } = useUsage()

  return (
    <div className="page-wrap">
      <div>
        <h1 className="page-title">{t('usage.title')}</h1>
        <p className="page-subtitle mt-1">{t('usage.subtitle')}</p>
      </div>

      {isLoading && <p className="text-slate-500 text-sm">{t('usage.loading')}</p>}
      {error && (
        <p className="text-rose-500 text-sm">
          {t('usage.loadFailed', { message: error instanceof Error ? error.message : String(error) })}
        </p>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.inputTokens')}</div>
              <div className="text-2xl font-bold text-slate-900">
                {(data.totalInputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.outputTokens')}</div>
              <div className="text-2xl font-bold text-slate-900">
                {(data.totalOutputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="metric-card">
              <div className="text-xs text-slate-500 mb-1">{t('usage.totalCost')}</div>
              <div className="text-2xl font-bold text-red-600">
                ${(data.totalCostUsd ?? 0).toFixed(4)}
              </div>
            </div>
          </div>

          {data.byDay && data.byDay.length > 0 && (
            <div className="panel-card p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-4">{t('usage.dailyUsage')}</h2>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data.byDay}>
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: '#ffffffd9', border: '1px solid #e2e8f0', borderRadius: '10px' }}
                    labelStyle={{ color: '#334155' }}
                  />
                  <Bar dataKey="inputTokens" fill="#dc2626" name="Input" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="outputTokens" fill="#f87171" name="Output" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {data.byModel && Object.keys(data.byModel).length > 0 && (
            <div className="panel-card p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">{t('usage.byModel')}</h2>
              <div className="space-y-2">
                {Object.entries(data.byModel).map(([model, stats]) => (
                  <div key={model} className="flex items-center gap-4 text-sm">
                    <span className="text-slate-700 flex-1 font-mono text-xs truncate">{model}</span>
                    <span className="text-slate-500 shrink-0">{stats.inputTokens.toLocaleString()} {t('usage.in')}</span>
                    <span className="text-slate-500 shrink-0">{stats.outputTokens.toLocaleString()} {t('usage.out')}</span>
                    <span className="text-red-600 shrink-0">${stats.costUsd.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
