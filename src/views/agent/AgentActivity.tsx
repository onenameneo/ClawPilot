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
      <div className="page-wrap text-slate-500 text-sm">
        No recent activity for this agent.
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <h2 className="text-sm font-semibold text-slate-800">Recent Activity</h2>
      {runs.map(run => (
        <AgentRunCard key={run.id} run={run} />
      ))}
    </div>
  )
}
