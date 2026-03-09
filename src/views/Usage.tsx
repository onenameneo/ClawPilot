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
      <h1 className="text-xl font-semibold">Usage & Cost</h1>

      {isLoading && <p className="text-gray-400 text-sm">Loading usage…</p>}
      {error && (
        <p className="text-red-400 text-sm">
          Failed to load: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {data && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <div className="text-xs text-gray-500 mb-1">Input Tokens</div>
              <div className="text-2xl font-bold">
                {(data.totalInputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <div className="text-xs text-gray-500 mb-1">Output Tokens</div>
              <div className="text-2xl font-bold">
                {(data.totalOutputTokens ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <div className="text-xs text-gray-500 mb-1">Total Cost</div>
              <div className="text-2xl font-bold text-orange-400">
                ${(data.totalCostUsd ?? 0).toFixed(4)}
              </div>
            </div>
          </div>

          {/* Daily chart */}
          {data.byDay && data.byDay.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <h2 className="text-sm font-medium text-gray-300 mb-4">Daily Token Usage</h2>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data.byDay}>
                  <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: '6px' }}
                    labelStyle={{ color: '#d1d5db' }}
                  />
                  <Bar dataKey="inputTokens" fill="#f97316" name="Input" />
                  <Bar dataKey="outputTokens" fill="#fb923c" name="Output" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* By model */}
          {data.byModel && Object.keys(data.byModel).length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <h2 className="text-sm font-medium text-gray-300 mb-3">By Model</h2>
              <div className="space-y-2">
                {Object.entries(data.byModel).map(([model, stats]) => (
                  <div key={model} className="flex items-center gap-4 text-sm">
                    <span className="text-gray-300 flex-1 font-mono text-xs truncate">{model}</span>
                    <span className="text-gray-400 shrink-0">{stats.inputTokens.toLocaleString()} in</span>
                    <span className="text-gray-400 shrink-0">{stats.outputTokens.toLocaleString()} out</span>
                    <span className="text-orange-400 shrink-0">${stats.costUsd.toFixed(4)}</span>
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
