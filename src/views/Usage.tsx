import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useUsage } from '../hooks/useUsage'

export function Usage() {
  const { data, isLoading, error } = useUsage()

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold font-heading text-gray-900">Usage & Cost</h1>

      {isLoading && <p className="text-gray-400 text-sm">Loading usage…</p>}
      {error && (
        <p className="text-red-500 text-sm">
          Failed to load: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {data && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
              <div className="text-xs text-gray-500 mb-1">Input Tokens</div>
              <div className="text-xl font-bold text-gray-900">
                {(data.totalInputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
              <div className="text-xs text-gray-500 mb-1">Output Tokens</div>
              <div className="text-xl font-bold text-gray-900">
                {(data.totalOutputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
              <div className="text-xs text-gray-500 mb-1">Total Cost</div>
              <div className="text-xl font-bold text-red-600">
                ${(data.totalCostUsd ?? 0).toFixed(4)}
              </div>
            </div>
          </div>

          {data.byDay && data.byDay.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Daily Token Usage</h2>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data.byDay}>
                  <XAxis dataKey="date" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: '#ffffff', border: '1px solid #e4e4e7', borderRadius: '6px' }}
                    labelStyle={{ color: '#3f3f46' }}
                  />
                  <Bar dataKey="inputTokens" fill="#dc2626" name="Input" />
                  <Bar dataKey="outputTokens" fill="#f87171" name="Output" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {data.byModel && Object.keys(data.byModel).length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-3">By Model</h2>
              <div className="space-y-2">
                {Object.entries(data.byModel).map(([model, stats]) => (
                  <div key={model} className="flex items-center gap-4 text-sm">
                    <span className="text-gray-600 flex-1 font-mono text-xs truncate">{model}</span>
                    <span className="text-gray-500 shrink-0">{stats.inputTokens.toLocaleString()} in</span>
                    <span className="text-gray-500 shrink-0">{stats.outputTokens.toLocaleString()} out</span>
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
