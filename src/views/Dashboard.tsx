import { useAgents } from '../hooks/useAgents'
import { useChannels } from '../hooks/useChannels'
import { useUsage } from '../hooks/useUsage'
import { useGatewayStore } from '../store'
import { Link } from 'react-router-dom'
import { Bot, Radio, DollarSign, Wifi, WifiOff, Activity, MessageSquare } from 'lucide-react'

export function Dashboard() {
  const connectionStatus = useGatewayStore(s => s.connectionStatus)
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const { data: agents = [] } = useAgents()
  const { data: channels = [] } = useChannels()
  const { data: usage } = useUsage()

  const connectedChannels = channels.filter(c => c.status === 'connected').length

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-2xl font-bold font-heading text-gray-900">Dashboard</h1>

      {/* Status cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className={`bg-white rounded-2xl shadow-sm border border-gray-200/60 p-5 border-l-4 ${connectionStatus === 'connected' ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            {connectionStatus === 'connected' ? <Wifi className="w-3.5 h-3.5 text-emerald-600" /> : <WifiOff className="w-3.5 h-3.5 text-red-500" />}
            Gateway
          </div>
          <div className={`text-xl font-bold capitalize ${connectionStatus === 'connected' ? 'text-emerald-600' : 'text-red-500'}`}>
            {connectionStatus}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-5 border-l-4 border-l-red-500">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <Bot className="w-3.5 h-3.5" />
            Agents
          </div>
          <div className="text-xl font-bold text-gray-900">{agents.length}</div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-5 border-l-4 border-l-blue-500">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <Radio className="w-3.5 h-3.5" />
            Channels
          </div>
          <div className="text-xl font-bold text-gray-900">{connectedChannels}/{channels.length}</div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-5 border-l-4 border-l-amber-500">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <DollarSign className="w-3.5 h-3.5" />
            Cost
          </div>
          <div className="text-xl font-bold text-amber-600">${(usage?.totalCostUsd ?? 0).toFixed(2)}</div>
        </div>
      </div>

      {/* Agent list with status */}
      <div>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Agents</h2>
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
              const lastRun = runs[0]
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

                  {/* Status row */}
                  <div className="flex items-center gap-3 text-[11px] text-gray-400">
                    {recentCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Activity className="w-3 h-3" />
                        {recentCount} recent run{recentCount !== 1 ? 's' : ''}
                      </span>
                    )}
                    {lastRun && (
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {lastRun.status}
                      </span>
                    )}
                  </div>

                  {/* Tags */}
                  <div className="flex gap-1.5 mt-3">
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
    </div>
  )
}
