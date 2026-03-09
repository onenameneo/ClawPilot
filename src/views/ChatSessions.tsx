import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../store'
import { useSessions, useSessionTranscript } from '../hooks/useSessions'
import { SessionList } from '../components/SessionList'
import { ChatTranscript } from '../components/ChatTranscript'
import { ComposeBox } from '../components/ComposeBox'

export function ChatSessions() {
  const { activeSessionId, setActiveSessionId } = useGatewayStore()
  const { data: sessions = [], isLoading, error } = useSessions()
  const { data: transcript, isLoading: transcriptLoading } = useSessionTranscript(activeSessionId)
  const qc = useQueryClient()

  if (isLoading) return <div className="p-6 text-gray-400 text-sm">Loading sessions…</div>
  if (error) return (
    <div className="p-6 text-red-400 text-sm">
      Failed to load sessions: {error instanceof Error ? error.message : String(error)}
    </div>
  )

  return (
    <div className="flex h-full">
      <SessionList
        sessions={sessions}
        activeId={activeSessionId}
        onSelect={setActiveSessionId}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {!activeSessionId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-gray-500 text-sm">Select a session to view the transcript</p>
              <p className="text-gray-600 text-xs mt-1">{sessions.length} session{sessions.length !== 1 ? 's' : ''} available</p>
            </div>
          </div>
        ) : (
          <>
            {transcriptLoading && !transcript ? (
              <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
                Loading transcript…
              </div>
            ) : transcript ? (
              <ChatTranscript transcript={transcript} />
            ) : null}
            <ComposeBox
              sessionId={activeSessionId}
              onSent={() => void qc.invalidateQueries({ queryKey: ['session', activeSessionId] })}
            />
          </>
        )}
      </div>
    </div>
  )
}
