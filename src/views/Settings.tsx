import { useGatewayStore } from '../store'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export function Settings() {
  const connectionStatus = useGatewayStore(s => s.connectionStatus)
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ ok: boolean; version: string }>('/health'),
    refetchInterval: 10_000,
  })

  return (
    <div className="p-8 max-w-lg">
      <h1 className="text-2xl font-bold font-heading text-gray-900 mb-2">Settings</h1>
      <p className="text-sm text-gray-500 mb-6">Backend & gateway connection info.</p>

      <div className="space-y-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
          <p className="text-xs text-gray-500 font-medium mb-1">Backend Status</p>
          <p className="text-sm">
            {health?.ok ? (
              <span className="text-emerald-500 font-medium">Connected (v{health.version})</span>
            ) : (
              <span className="text-red-500 font-medium">Not reachable</span>
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
          <p className="text-xs text-gray-500 font-medium mb-1">Gateway Status</p>
          <p className="text-sm">
            <span className={
              connectionStatus === 'connected' ? 'text-emerald-500 font-medium' :
              connectionStatus === 'error' ? 'text-red-500 font-medium' :
              'text-amber-500 font-medium'
            }>
              {connectionStatus}
            </span>
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200/60 p-5">
          <p className="text-xs text-gray-500 font-medium mb-1">Architecture</p>
          <p className="text-xs text-gray-500">
            The backend (Hono.js) connects to OpenClaw gateway via WebSocket. Token is server-custodied from{' '}
            <code className="text-red-600 bg-red-50 px-1.5 rounded">~/.openclaw/openclaw.json</code>
          </p>
          <p className="text-xs text-gray-500 mt-2">
            Frontend connects to backend via REST + SSE (no browser WebSocket).
          </p>
        </div>
      </div>
    </div>
  )
}
