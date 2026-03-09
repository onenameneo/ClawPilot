import { useGatewayStore } from '../store'
import { AgentRunCard } from '../components/AgentRunCard'

export function AgentActivity() {
  const { agentRuns, clearAgentRuns } = useGatewayStore()
  const activeCount = agentRuns.filter(
    r => r.status === 'running' || r.status === 'thinking' || r.status === 'tool_call'
  ).length

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Agent Activity</h1>
          {activeCount > 0 && (
            <p className="text-xs text-blue-400 mt-0.5">{activeCount} active run{activeCount > 1 ? 's' : ''}</p>
          )}
        </div>
        {agentRuns.length > 0 && (
          <button
            onClick={clearAgentRuns}
            className="text-xs text-gray-400 hover:text-gray-200 border border-gray-700 rounded px-2.5 py-1 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {agentRuns.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 text-sm">No agent runs yet.</p>
          <p className="text-gray-600 text-xs mt-1">Activity will appear here in real-time when OpenClaw processes requests.</p>
        </div>
      ) : (
        agentRuns.map(run => <AgentRunCard key={run.id} run={run} />)
      )}
    </div>
  )
}
