import { useState, useEffect, useRef } from 'react'
import type { SessionTranscript, SessionMessage, ContentBlock, AgentRunEvent } from '../types/openclaw'

function Collapsible({ text, maxLines = 8 }: { text: string; maxLines?: number }) {
  const [expanded, setExpanded] = useState(false)
  const lines = text.split('\n')
  const needsCollapse = lines.length > maxLines || text.length > 800

  if (!needsCollapse) {
    return <div className="whitespace-pre-wrap break-words">{text}</div>
  }

  return (
    <div>
      <div className={`whitespace-pre-wrap break-words overflow-hidden ${expanded ? '' : `line-clamp-${maxLines}`}`}
        style={expanded ? undefined : { WebkitLineClamp: maxLines, display: '-webkit-box', WebkitBoxOrient: 'vertical' }}
      >
        {text}
      </div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="text-red-600 hover:text-red-700 text-xs mt-1 underline underline-offset-2"
      >
        {expanded ? 'Collapse' : `Expand (${lines.length} lines)`}
      </button>
    </div>
  )
}

function ContentBlockView({ block }: { block: ContentBlock }) {
  if (block.type === 'text') {
    return <Collapsible text={block.text} />
  }

  if (block.type === 'thinking') {
    return (
      <details className="group">
        <summary className="text-purple-600 text-xs cursor-pointer select-none">
          Thinking...
        </summary>
        <div className="mt-1 text-gray-500 text-xs italic whitespace-pre-wrap break-words">
          <Collapsible text={block.thinking} maxLines={6} />
        </div>
      </details>
    )
  }

  if (block.type === 'toolCall') {
    const argsStr = typeof block.arguments === 'string'
      ? block.arguments
      : JSON.stringify(block.arguments, null, 2)
    return (
      <details className="group">
        <summary className="text-amber-600 text-xs cursor-pointer select-none">
          Tool: {block.name}
        </summary>
        <pre className="mt-1 text-gray-500 text-[11px] whitespace-pre-wrap break-words overflow-hidden">
          <Collapsible text={argsStr} maxLines={6} />
        </pre>
      </details>
    )
  }

  if (block.type === 'toolResult' && block.content) {
    const text = block.content.map(c => c.text ?? '').join('\n')
    return (
      <details className="group">
        <summary className="text-blue-600 text-xs cursor-pointer select-none">
          Tool Result
        </summary>
        <pre className="mt-1 text-gray-500 text-[11px] whitespace-pre-wrap break-words overflow-hidden">
          <Collapsible text={text} maxLines={6} />
        </pre>
      </details>
    )
  }

  return null
}

function MessageBubble({ msg }: { msg: SessionMessage }) {
  const isUser = msg.role === 'user'
  const isToolResult = msg.role === 'toolResult' || msg.role === 'tool'
  const isOptimistic = msg.id.startsWith('optimistic-')

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`rounded-lg px-3 py-2 text-sm ${
          isUser
            ? 'max-w-[85%] bg-red-50 text-gray-800'
            : isToolResult
              ? 'max-w-full w-full bg-gray-50 text-gray-600 text-xs border border-gray-200/60'
              : 'max-w-[90%] bg-white border border-gray-200/60 text-gray-700'
        } ${isOptimistic ? 'opacity-60' : ''}`}
      >
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] text-gray-400 font-sans">
            {isUser ? 'User' : isToolResult ? 'Tool Result' : 'Assistant'}
          </span>
          {isOptimistic && (
            <span className="text-[10px] text-gray-400 italic">sending...</span>
          )}
          {msg.model && (
            <span className="text-[10px] text-gray-400">{msg.model}</span>
          )}
          {msg.timestamp && (
            <span className="text-[10px] text-gray-400 ml-auto">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          {msg.content.map((block, i) => (
            <ContentBlockView key={i} block={block} />
          ))}
        </div>
      </div>
    </div>
  )
}

function PulsingDot({ color = 'bg-red-500' }: { color?: string }) {
  return (
    <span className="relative flex h-2 w-2">
      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${color} opacity-75`} />
      <span className={`relative inline-flex rounded-full h-2 w-2 ${color}`} />
    </span>
  )
}

function LiveStreamView({ events, statusLabel }: { events: AgentRunEvent[]; statusLabel: string }) {
  const textChunks = events.filter(e => e.type === 'text').map(e => (e as { text: string }).text)
  const streamedText = textChunks.join('')

  const lastThinking = [...events].reverse().find(e => e.type === 'thinking')
  const lastTool = [...events].reverse().find(e => e.type === 'tool_call')

  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] bg-white border border-red-200 text-gray-700 rounded-lg px-3 py-2 text-sm">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] text-gray-400 font-sans">Assistant</span>
          <div className="flex items-center gap-1.5">
            <PulsingDot />
            <span className="text-[10px] text-red-600">
              {statusLabel === 'thinking' ? 'Thinking...' :
               statusLabel === 'tool_call' ? 'Using tool...' :
               statusLabel === 'generating' ? 'Writing...' : 'Processing...'}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          {lastThinking && lastThinking.type === 'thinking' && (
            <details className="group" open>
              <summary className="text-purple-600 text-xs cursor-pointer select-none">
                Thinking...
              </summary>
              <div className="mt-1 text-gray-500 text-xs italic whitespace-pre-wrap break-words">
                <Collapsible text={(lastThinking as { text: string }).text} maxLines={4} />
              </div>
            </details>
          )}

          {lastTool && lastTool.type === 'tool_call' && (
            <div className="text-amber-600 text-xs">
              Tool: {(lastTool as { toolName: string }).toolName}
            </div>
          )}

          {streamedText && (
            <div className="whitespace-pre-wrap break-words">{streamedText}</div>
          )}

          {events.filter(e => e.type === 'tool_result').map((e, i) => {
            const r = e as { toolName: string; result: unknown }
            const txt = typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2)
            return (
              <details key={i} className="group">
                <summary className="text-blue-600 text-xs cursor-pointer select-none">
                  Result: {r.toolName}
                </summary>
                <pre className="mt-1 text-gray-500 text-[11px] whitespace-pre-wrap break-words overflow-hidden">
                  <Collapsible text={txt?.slice(0, 2000) ?? ''} maxLines={4} />
                </pre>
              </details>
            )
          })}

          {events.filter(e => e.type === 'error').map((e, i) => (
            <div key={i} className="text-red-500 text-xs">
              Error: {(e as { message: string }).message}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

interface Props {
  transcript: SessionTranscript
  liveEvents?: AgentRunEvent[]
  isStreaming?: boolean
  statusLabel?: string
}

export function ChatTranscript({ transcript, liveEvents = [], isStreaming = false, statusLabel = 'idle' }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const isAtBottomRef = useRef(true)

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
  }

  useEffect(() => {
    if (isAtBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript.messages.length, liveEvents.length])

  if (transcript.messages.length === 0 && !isStreaming) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
        No messages in this session.
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto p-4 space-y-2"
    >
      {transcript.messages.map(msg => (
        <MessageBubble key={msg.id} msg={msg} />
      ))}

      {isStreaming && liveEvents.length > 0 && (
        <LiveStreamView events={liveEvents} statusLabel={statusLabel} />
      )}

      {isStreaming && liveEvents.length === 0 && (
        <div className="flex justify-start">
          <div className="bg-gray-50 rounded-lg px-3 py-2 flex items-center gap-2">
            <PulsingDot />
            <span className="text-gray-400 text-xs">Agent is processing...</span>
          </div>
        </div>
      )}
    </div>
  )
}
