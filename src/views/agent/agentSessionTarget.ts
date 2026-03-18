import type { Session, SessionCategory } from '../../types/openclaw'
import type { SessionListView } from '../../components/SessionList'

interface ResolveAgentSessionTargetInput {
  agentId?: string
  activeSessionId: string | null
  activeSession: Session | null
  sessionView: SessionListView
}

interface AgentSessionTarget {
  sessionKey: string | null
  category: SessionCategory | null
  isDraftMainSession: boolean
}

export function resolveAgentSessionTarget({
  agentId,
  activeSessionId,
  activeSession,
  sessionView,
}: ResolveAgentSessionTargetInput): AgentSessionTarget {
  if (activeSessionId) {
    return {
      sessionKey: activeSessionId,
      category: activeSession?.category ?? null,
      isDraftMainSession: false,
    }
  }

  if (sessionView !== 'chat' || !agentId?.trim()) {
    return {
      sessionKey: null,
      category: null,
      isDraftMainSession: false,
    }
  }

  return {
    sessionKey: `agent:${agentId.trim()}:main`,
    category: 'chat',
    isDraftMainSession: true,
  }
}
