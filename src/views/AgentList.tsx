import { useAgents } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { Link } from 'react-router-dom'
import { Bot, Activity } from 'lucide-react'

export function AgentList() {
  const { data: agents = [], isLoading, error } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)

  if (isLoading) return <div className="p-6 text-gray-400 text-sm">Loading agents…</div>
  if (error) return <div className="p-6 text-red-500 text-sm">Failed to load agents: {error.message}</div>

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold font-heading text-gray-900 mb-6">Agents</h1>
      {agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <Bot className="w-10 h-10 mb-3" />
          <p className="text-sm">No agents found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map(agent => {
            const runs = agentRuns.filter(r => r.agentId === agent.id)
            const isBusy = runs.some(r => r.status === 'running')
            const recentCount = runs.length

            return (
              <Link
                key={agent.id}
                to={`/agents/${agent.id}`}
                className="group bg-white rounded-2xl shadow-sm border border-gray-200/60 p-5 hover:shadow-md hover:border-red-200 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                      <Bot className="w-5 h-5 text-red-500" />
                    </div>
                    {isBusy && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white animate-pulse" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold font-heading text-gray-800 group-hover:text-red-600 transition-colors truncate">{agent.name}</div>
                    <div className="text-[11px] text-gray-400">@{agent.id}</div>
                  </div>
                  {isBusy && (
                    <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">Active</span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-[11px] text-gray-400 mb-3">
                  {recentCount > 0 && (
                    <span className="flex items-center gap-1">
                      <Activity className="w-3 h-3" />
                      {recentCount} recent run{recentCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                <div className="flex gap-1.5">
                  {agent.hasSOUL && <span className="text-[10px] bg-red-50 text-red-600 px-1.5 py-0.5 rounded font-medium">SOUL</span>}
                  {agent.hasMemory && <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-medium">Memory</span>}
                  {agent.hasSkills && <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded font-medium">Skills</span>}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
