import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Agent, AgentDetail } from '../types/openclaw'

export function useAgents() {
  return useQuery({
    queryKey: ['agents'],
    queryFn: async () => {
      const raw = await api<{ agents: Agent[] }>('/workspace/agents')
      return raw.agents
    },
    refetchInterval: 10_000,
    refetchOnWindowFocus: 'always',
  })
}

export function useAgentDetail(agentId: string | undefined) {
  return useQuery({
    queryKey: ['agent', agentId],
    queryFn: () => api<AgentDetail>(`/workspace/agents/${agentId}`),
    enabled: !!agentId,
    refetchInterval: 10_000,
    refetchOnWindowFocus: 'always',
  })
}

export function useAgentMemory(agentId: string | undefined) {
  return useQuery({
    queryKey: ['agent-memory', agentId],
    queryFn: () => api<{ memory: string | null; logs: Array<{ date: string }> }>(`/workspace/agents/${agentId}/memory`),
    enabled: !!agentId,
  })
}

export function useAgentSkills(agentId: string | undefined) {
  return useQuery({
    queryKey: ['agent-skills', agentId],
    queryFn: () => api<{ workspace: Array<{ name: string; description?: string }>; shared: Array<{ name: string; description?: string }> }>(`/workspace/agents/${agentId}/skills`),
    enabled: !!agentId,
  })
}

export function useWorkspaceFile(agentId: string | undefined, filename: string) {
  return useQuery({
    queryKey: ['workspace-file', agentId, filename],
    queryFn: () => api<{ filename: string; content: string }>(`/workspace/agents/${agentId}/file/${filename}`),
    enabled: !!agentId,
  })
}
