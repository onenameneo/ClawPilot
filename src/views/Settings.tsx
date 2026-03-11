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
    <div className="page-wrap max-w-3xl">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle mt-1">Backend, gateway, and runtime architecture details.</p>
      </div>

      <div className="space-y-4">
        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">Backend Status</p>
          <p className="text-sm">
            {health?.ok ? (
              <span className="text-emerald-600 font-medium">Connected (v{health.version})</span>
            ) : (
              <span className="text-rose-500 font-medium">Not reachable</span>
            )}
          </p>
        </div>

        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">Gateway Status</p>
          <p className="text-sm">
            <span className={
              connectionStatus === 'connected' ? 'text-emerald-600 font-medium' :
              connectionStatus === 'error' ? 'text-rose-500 font-medium' :
              'text-amber-500 font-medium'
            }>
              {connectionStatus}
            </span>
          </p>
        </div>

        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">Architecture</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            The backend (Hono.js) connects to OpenClaw gateway via WebSocket. Token is server-custodied from{' '}
            <code className="text-slate-700 bg-red-50 px-1.5 rounded">~/.openclaw/openclaw.json</code>
          </p>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            Frontend connects to backend via REST + SSE (no browser WebSocket).
          </p>
        </div>
      </div>
    </div>
  )
}
