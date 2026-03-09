import { useGatewayStore } from '../store'
import { useChannels } from '../hooks/useChannels'
import { useUsage } from '../hooks/useUsage'

interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  accent?: boolean
}

function StatCard({ label, value, sub, accent }: StatCardProps) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
      <div className="text-xs text-gray-500 mb-1.5">{label}</div>
      <div className={`text-3xl font-bold ${accent ? 'text-orange-400' : ''}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
    </div>
  )
}

const STATUS_DOT: Record<string, string> = {
  complete:  'bg-green-500',
  error:     'bg-red-500',
  running:   'bg-blue-500 animate-pulse',
  thinking:  'bg-purple-500 animate-pulse',
  tool_call: 'bg-yellow-500 animate-pulse',
}

export function Overview() {
  const { connectionStatus, agentRuns } = useGatewayStore()
  const { data: channels } = useChannels()
  const { data: usage } = useUsage()

  const activeRuns = agentRuns.filter(
    r => r.status === 'running' || r.status === 'thinking' || r.status === 'tool_call'
  )
  const connectedChannels = channels?.filter(c => c.status === 'connected').length ?? 0

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold mb-6">Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Gateway"
          value={connectionStatus === 'connected' ? '✓ Online' : '✗ Offline'}
          sub={connectionStatus}
        />
        <StatCard
          label="Active Agents"
          value={activeRuns.length}
          sub={`${agentRuns.length} total recorded`}
        />
        <StatCard
          label="Connected Channels"
          value={connectedChannels}
          sub={channels ? `of ${channels.length} configured` : 'loading…'}
        />
        <StatCard
          label="Total Cost"
          value={`$${(usage?.totalCostUsd ?? 0).toFixed(4)}`}
          sub="all time"
          accent
        />
      </div>

      <div>
        <h2 className="text-sm font-medium text-gray-400 mb-3">Recent Agent Runs</h2>
        {agentRuns.length === 0 ? (
          <p className="text-gray-500 text-sm">No recent activity.</p>
        ) : (
          <div className="space-y-1.5">
            {agentRuns.slice(0, 8).map(run => (
              <div
                key={run.id}
                className="bg-gray-900 border border-gray-800 rounded px-3 py-2 flex items-center gap-3 text-sm"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[run.status] ?? 'bg-gray-500'}`} />
                <span className="font-mono text-xs text-gray-400 flex-1 truncate">
                  {run.sessionId ? `session:${run.sessionId.slice(0, 12)}` : run.id.slice(0, 16)}
                </span>
                <span className="text-gray-500 text-xs capitalize shrink-0">{run.status}</span>
                <span className="text-gray-600 text-xs shrink-0">
                  {run.events.length} event{run.events.length !== 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
