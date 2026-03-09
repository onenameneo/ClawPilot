import type { SessionTranscript } from '../types/openclaw'

export function ChatTranscript({ transcript }: { transcript: SessionTranscript }) {
  if (transcript.messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
        No messages in this session.
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {transcript.messages.map(msg => (
        <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[72%] rounded-lg px-3 py-2 text-sm ${
              msg.role === 'user'
                ? 'bg-orange-500/20 text-orange-100'
                : msg.role === 'tool'
                  ? 'bg-gray-800 text-gray-300 font-mono text-xs border border-gray-700'
                  : 'bg-gray-800 text-gray-100'
            }`}
          >
            {msg.role === 'tool' && msg.toolName && (
              <div className="text-yellow-400 text-xs mb-1">⚙ {msg.toolName}</div>
            )}
            <div className="whitespace-pre-wrap break-words">{msg.content}</div>
            {msg.createdAt && (
              <div className="text-xs text-gray-600 mt-1 text-right">
                {new Date(msg.createdAt).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
