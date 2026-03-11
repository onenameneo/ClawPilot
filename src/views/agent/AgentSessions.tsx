import { useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../../store'
import { useSessions, useSessionTranscript } from '../../hooks/useSessions'
import { useSessionStream, useStreamStore } from '../../hooks/useSessionStream'
import { SessionList } from '../../components/SessionList'
import { ChatTranscript } from '../../components/ChatTranscript'
import { ComposeBox } from '../../components/ComposeBox'
import type { SessionTranscript, SessionMessage } from '../../types/openclaw'

export function AgentSessions() {
  const { agentId } = useParams()
  const { activeSessionId, setActiveSessionId } = useGatewayStore()
  const { data: allSessions = [], isLoading } = useSessions()
  const qc = useQueryClient()

  const sessions = allSessions.filter(s => s.agentId === agentId || s.key.includes(`:${agentId}:`))

  const { data: transcript, isLoading: transcriptLoading } = useSessionTranscript(activeSessionId)
  useSessionStream(activeSessionId)
  const { liveEvents, isStreaming, statusLabel } = useStreamStore()

  const handleSent = (message: string) => {
    if (!activeSessionId) return
    const sessionKey = activeSessionId
    const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    qc.setQueryData<SessionTranscript>(['session', sessionKey], (old) => {
      const optimistic: SessionMessage = {
        id: optimisticId,
        role: 'user',
        content: [{ type: 'text', text: message }],
        timestamp: Date.now(),
      }
      if (!old) {
        return { sessionId: sessionKey, messages: [optimistic] }
      }
      return { ...old, messages: [...old.messages, optimistic] }
    })

    return () => {
      qc.setQueryData<SessionTranscript>(['session', sessionKey], (old) => {
        if (!old) return old
        return {
          ...old,
          messages: old.messages.filter((msg) => msg.id !== optimisticId),
        }
      })
    }
  }

  if (isLoading) return <div className="page-wrap text-slate-500 text-sm">Loading sessions…</div>

  return (
    <div className="flex h-full">
      <SessionList
        sessions={sessions}
        activeId={activeSessionId}
        onSelect={(id) => {
          const s = sessions.find(s => s.id === id)
          setActiveSessionId(s?.key ?? id)
        }}
      />
      <div className="flex-1 flex flex-col min-w-0">
        {!activeSessionId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center panel-card px-7 py-8">
              <p className="text-slate-700 text-sm font-medium">Select a session</p>
              <p className="text-slate-500 text-xs mt-1">{sessions.length} session{sessions.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
        ) : (
          <>
            {transcriptLoading && !transcript ? (
              <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">Loading…</div>
            ) : transcript ? (
              <ChatTranscript transcript={transcript} liveEvents={liveEvents} isStreaming={isStreaming} statusLabel={statusLabel} />
            ) : null}
            <ComposeBox sessionKey={activeSessionId} onSent={handleSent} />
          </>
        )}
      </div>
    </div>
  )
}
