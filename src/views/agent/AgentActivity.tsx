import { useParams } from 'react-router-dom'
import { useGatewayStore } from '../../store'
import { AgentRunCard } from '../../components/AgentRunCard'

export function AgentActivity() {
  const { agentId } = useParams()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  // Filter runs for this agent (by sessionId containing agentId)
  const runs = agentRuns.filter(r =>
    r.sessionId?.includes(`:${agentId}:`) || r.sessionId?.startsWith(`${agentId}:`)
  )

  if (runs.length === 0) {
    return (
      <div className="p-6 text-gray-400 text-sm">
        No recent activity for this agent.
      </div>
    )
  }

  return (
    <div className="p-6 space-y-3">
      <h2 className="text-sm font-semibold text-gray-700">Recent Activity</h2>
      {runs.map(run => (
        <AgentRunCard key={run.id} run={run} />
      ))}
    </div>
  )
}
