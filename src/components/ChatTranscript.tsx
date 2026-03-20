import { useState, useEffect, useRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Brain, Wrench, CheckCircle2, AlertCircle, Copy, Check, ChevronDown, MessageSquare, Paperclip, FileText, Image as ImageIcon } from 'lucide-react'
import type { SessionTranscript, SessionMessage, ContentBlock, AgentRunEvent } from '../types/openclaw'

/* ── Copy button for code blocks ── */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button
      onClick={copy}
      className="absolute top-2 right-2 p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer opacity-0 group-hover/code:opacity-100"
      aria-label="Copy code"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  )
}

/* ── Markdown renderer ── */
function Markdown({ content, streaming = false }: { content: string; streaming?: boolean }) {
  return (
    <div className={`chat-markdown ${streaming ? 'streaming-cursor' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre({ children, ...props }) {
            const codeText = extractCodeText(children)
            return (
              <div className="relative group/code">
                {codeText && <CopyButton text={codeText} />}
                <pre {...props}>{children}</pre>
              </div>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

function extractCodeText(children: React.ReactNode): string {
  if (!children) return ''
  if (typeof children === 'string') return children
  if (Array.isArray(children)) return children.map(extractCodeText).join('')
  if (typeof children === 'object' && children !== null && 'props' in children) {
    const el = children as React.ReactElement<{ children?: React.ReactNode }>
    return extractCodeText(el.props.children)
  }
  return ''
}

/* ── Collapsible wrapper for long content ── */
function Collapsible({ children, maxHeight = 200, defaultOpen = false }: {
  children: React.ReactNode
  maxHeight?: number
  defaultOpen?: boolean
}) {
  const [expanded, setExpanded] = useState(defaultOpen)
  const { t } = useTranslation()

  return (
    <div>
      <div
        className="overflow-hidden transition-all duration-200"
        style={!expanded ? { maxHeight } : undefined}
      >
        {children}
      </div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-slate-600 hover:text-slate-700 text-[11px] mt-1 font-medium cursor-pointer"
      >
        <ChevronDown size={12} className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        {expanded ? t('common.showLess') : t('common.showMore')}
      </button>
    </div>
  )
}

/* ── Event cards for thinking / tool_call / tool_result ── */
function ThinkingCard({ text, defaultOpen = false }: { text: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const { t } = useTranslation()
  return (
    <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer hover:bg-slate-100/80 transition-colors"
      >
        <Brain size={14} className="text-red-500 shrink-0" strokeWidth={2} />
        <span className="text-[12px] font-medium text-slate-700">{t('chat.thinking')}</span>
        <ChevronDown size={13} className={`ml-auto text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-2.5 border-t border-slate-200/75">
          <Collapsible maxHeight={160}>
            <p className="text-[12px] text-slate-600 leading-relaxed whitespace-pre-wrap break-words pt-2">{text}</p>
          </Collapsible>
        </div>
      )}
    </div>
  )
}

function ToolCallCard({ name, args, defaultOpen = false }: { name: string; args: unknown; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const argsStr = useMemo(() =>
    typeof args === 'string' ? args : JSON.stringify(args, null, 2),
    [args]
  )
  return (
    <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer hover:bg-amber-50 transition-colors"
      >
        <Wrench size={13} className="text-amber-600 shrink-0" strokeWidth={2} />
        <span className="text-[12px] font-medium text-amber-800">{name}</span>
        <ChevronDown size={13} className={`ml-auto text-amber-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-2.5 border-t border-amber-100">
          <Collapsible maxHeight={200}>
            <pre className="text-[11px] text-amber-900/70 leading-relaxed whitespace-pre-wrap break-all font-mono pt-2">{argsStr}</pre>
          </Collapsible>
        </div>
      )}
    </div>
  )
}

function ToolResultCard({ content, toolName }: { content?: Array<{ type: string; text?: string }>; toolName?: string }) {
  const [open, setOpen] = useState(false)
  const { t } = useTranslation()
  const text = content?.map(c => c.text ?? '').join('\n') ?? ''
  if (!text) return null
  return (
    <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer hover:bg-blue-50 transition-colors"
      >
        <CheckCircle2 size={13} className="text-blue-500 shrink-0" strokeWidth={2} />
        <span className="text-[12px] font-medium text-blue-700">{toolName ? `Result: ${toolName}` : t('chat.toolResult')}</span>
        <span className="text-[10px] text-blue-400 ml-1">{text.length > 100 ? `${(text.length / 1024).toFixed(1)}KB` : ''}</span>
        <ChevronDown size={13} className={`ml-auto text-blue-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-2.5 border-t border-blue-100">
          <Collapsible maxHeight={180}>
            <pre className="text-[11px] text-blue-900/60 leading-relaxed whitespace-pre-wrap break-all font-mono pt-2">{text.slice(0, 3000)}</pre>
          </Collapsible>
        </div>
      )}
    </div>
  )
}

function formatBytes(size?: number): string {
  if (!size || size <= 0) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function AttachmentBlockView({ block }: { block: Extract<ContentBlock, { type: 'attachment' }> }) {
  const isImage = block.kind === 'image'
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/85 px-3 py-2">
      <div className="flex items-center gap-2">
        {isImage ? <ImageIcon size={14} className="text-slate-500 shrink-0" /> : <FileText size={14} className="text-slate-500 shrink-0" />}
        <span className="text-xs text-slate-700 font-medium truncate">{block.name}</span>
        {block.sizeBytes ? <span className="text-[10px] text-slate-500 ml-auto">{formatBytes(block.sizeBytes)}</span> : null}
      </div>
      {isImage && block.previewUrl ? (
        <img
          src={block.previewUrl}
          alt={block.name}
          className="mt-2 max-h-64 max-w-[420px] w-full rounded-lg border border-slate-200/80 object-contain bg-white"
          loading="lazy"
        />
      ) : null}
      {block.mimeType ? (
        <p className="text-[10px] text-slate-500 mt-1">{block.mimeType}</p>
      ) : null}
    </div>
  )
}

/* ── Content block dispatcher ── */
function ContentBlockView({ block }: { block: ContentBlock }) {
  if (block.type === 'text') {
    return <Markdown content={block.text} />
  }
  if (block.type === 'thinking') {
    return <ThinkingCard text={block.thinking} />
  }
  if (block.type === 'toolCall') {
    return <ToolCallCard name={block.name} args={block.arguments} />
  }
  if (block.type === 'toolResult') {
    return <ToolResultCard content={block.content} />
  }
  if (block.type === 'attachment') {
    return <AttachmentBlockView block={block} />
  }
  return null
}

/* ── Message bubble ── */
function MessageBubble({ msg }: { msg: SessionMessage }) {
  const { t } = useTranslation()
  const isUser = msg.role === 'user'
  const isToolResult = msg.role === 'toolResult' || msg.role === 'tool'
  const hasAttachment = msg.content.some((block) => block.type === 'attachment')
  const isOptimistic = msg.id.startsWith('optimistic-')
  const [toolOpen, setToolOpen] = useState(false)
  const showContent = !isToolResult || toolOpen

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`rounded-2xl ${
          isUser
            ? 'max-w-[80%] bg-red-50/80 px-4 py-2.5 border border-slate-200/70'
            : isToolResult
              ? 'max-w-full w-full bg-slate-50/80 px-4 py-2.5 border border-slate-200/70'
              : 'max-w-[90%] bg-white/85 px-4 py-3 border border-slate-200/70 shadow-sm shadow-slate-200/40'
        } ${isOptimistic ? 'opacity-50' : ''}`}
      >
        {/* Header */}
        <div className="flex items-center gap-2 mb-1.5">
          <span className={`text-[10px] font-semibold tracking-wide uppercase flex items-center gap-1 ${
            isUser ? 'text-slate-500' : isToolResult ? 'text-slate-500' : 'text-slate-500'
          }`}>
            {isUser && hasAttachment ? <Paperclip size={10} /> : null}
            {isUser ? t('chat.you') : isToolResult ? t('chat.tool') : t('chat.assistant')}
          </span>
          {isToolResult && msg.toolName && (
            <span className="text-[10px] text-slate-500 font-mono">{msg.toolName}</span>
          )}
          {isOptimistic && (
            <span className="text-[10px] text-slate-500 italic">{t('common.sending')}</span>
          )}
          {msg.model && (
            <span className="text-[10px] text-slate-500 font-mono">{msg.provider ? `${msg.provider}/${msg.model}` : msg.model}</span>
          )}
          {msg.usage && (msg.usage.input || msg.usage.output) ? (
            <span className="text-[10px] text-slate-400 font-mono tabular-nums">
              {msg.usage.input ? `↑${msg.usage.input}` : ''}{msg.usage.input && msg.usage.output ? ' ' : ''}{msg.usage.output ? `↓${msg.usage.output}` : ''}
              {msg.usage.cost?.total ? ` · $${msg.usage.cost.total.toFixed(4)}` : ''}
            </span>
          ) : null}
          {msg.timestamp && (
            <span className={`text-[10px] text-slate-500 tabular-nums ${isToolResult ? '' : 'ml-auto'}`}>
              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {isToolResult && (
            <button
              type="button"
              onClick={() => setToolOpen((v) => !v)}
              className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              <ChevronDown size={12} className={`transition-transform duration-200 ${toolOpen ? 'rotate-180' : ''}`} />
              {toolOpen ? t('common.collapse') : t('common.expand')}
            </button>
          )}
        </div>

        {/* Content */}
        {showContent ? (
          <div className={`space-y-2 ${isUser ? 'text-slate-900' : 'text-slate-700'}`}>
            {msg.content.map((block, i) => (
              <ContentBlockView key={i} block={block} />
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-slate-500 italic">
            {t('chat.toolCollapsed', { count: msg.content.length })}
          </p>
        )}
      </div>
    </div>
  )
}

/* ── Pulsing status indicator ── */
function StatusPulse({ label }: { label: string }) {
  const { t } = useTranslation()
  const config: Record<string, { color: string; textKey: string }> = {
    thinking: { color: 'bg-slate-500', textKey: 'chat.thinking' },
    tool_call: { color: 'bg-amber-500', textKey: 'chat.usingTool' },
    generating: { color: 'bg-red-500', textKey: 'chat.writing' },
    running: { color: 'bg-blue-500', textKey: 'chat.processing' },
  }
  const { color, textKey } = config[label] ?? config.running!
  const text = t(textKey)
  return (
    <div className="flex items-center gap-2">
      <span className="relative flex h-2 w-2">
        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${color} opacity-60`} />
        <span className={`relative inline-flex rounded-full h-2 w-2 ${color}`} />
      </span>
      <span className="text-[11px] font-medium text-slate-500">{text}</span>
    </div>
  )
}

/* ── Live stream view for active agent runs ── */
function LiveStreamView({ events, statusLabel }: { events: AgentRunEvent[]; statusLabel: string }) {
  const { t } = useTranslation()
  const textChunks = events.filter(e => e.type === 'text').map(e => (e as { text: string }).text)
  const streamedText = textChunks.join('')

  const lastThinking = [...events].reverse().find(e => e.type === 'thinking')
  const lastTool = [...events].reverse().find(e => e.type === 'tool_call')

  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] bg-white/85 border border-slate-200/70 shadow-sm shadow-slate-200/40 rounded-2xl px-4 py-3">
        {/* Status header */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-semibold tracking-wide uppercase text-slate-500">{t('chat.assistant')}</span>
          <StatusPulse label={statusLabel} />
        </div>

        <div className="space-y-2 text-slate-800/85">
          {/* Thinking */}
          {lastThinking && lastThinking.type === 'thinking' && (
            <ThinkingCard text={(lastThinking as { text: string }).text} defaultOpen />
          )}

          {/* Active tool */}
          {lastTool && lastTool.type === 'tool_call' && (
            <ToolCallCard
              name={(lastTool as { toolName: string }).toolName}
              args={(lastTool as { args: unknown }).args}
              defaultOpen
            />
          )}

          {/* Tool results */}
          {events.filter(e => e.type === 'tool_result').map((e, i) => {
            const r = e as { toolName: string; result: unknown }
            const txt = typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2)
            return (
              <div key={i} className="rounded-lg border border-blue-200/80 bg-blue-50/40 overflow-hidden">
                <button
                  className="w-full flex items-center gap-2 px-3 py-2 text-left cursor-pointer hover:bg-blue-50 transition-colors"
                  onClick={() => {}}
                >
                  <CheckCircle2 size={13} className="text-blue-500 shrink-0" strokeWidth={2} />
                  <span className="text-[12px] font-medium text-blue-700">Result: {r.toolName}</span>
                </button>
                <div className="px-3 pb-2.5 border-t border-blue-100">
                  <Collapsible maxHeight={120}>
                    <pre className="text-[11px] text-blue-900/60 leading-relaxed whitespace-pre-wrap break-all font-mono pt-2">
                      {txt?.slice(0, 2000) ?? ''}
                    </pre>
                  </Collapsible>
                </div>
              </div>
            )
          })}

          {/* Streamed text with cursor */}
          {streamedText && (
            <Markdown content={streamedText} streaming />
          )}

          {/* Errors */}
          {events.filter(e => e.type === 'error').map((e, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2">
              <AlertCircle size={14} className="text-rose-500 shrink-0 mt-0.5" />
              <span className="text-[12px] text-rose-600">{(e as { message: string }).message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ── Main transcript component ── */
interface Props {
  transcript: SessionTranscript
  liveEvents?: AgentRunEvent[]
  isStreaming?: boolean
  statusLabel?: string
  floatingComposer?: boolean
  floatingReadonlyHint?: boolean
}

export function getTranscriptBottomPaddingClass({ floatingComposer = false, floatingReadonlyHint = false }: {
  floatingComposer?: boolean
  floatingReadonlyHint?: boolean
}) {
  if (floatingComposer) return 'pb-72 md:pb-80'
  if (floatingReadonlyHint) return 'pb-24 md:pb-28'
  return 'pb-4'
}

export function ChatTranscript({
  transcript,
  liveEvents = [],
  isStreaming = false,
  statusLabel = 'idle',
  floatingComposer = false,
  floatingReadonlyHint = false,
}: Props) {
  const { t } = useTranslation()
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
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <MessageSquare className="w-5 h-5" />
          </div>
          <p className="text-slate-600 text-sm font-medium">{t('chat.noMessages')}</p>
          <p className="text-slate-500 text-xs mt-1">{t('chat.startConversation')}</p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={`h-full flex-1 overflow-y-auto px-5 pt-4 space-y-3 ${getTranscriptBottomPaddingClass({ floatingComposer, floatingReadonlyHint })}`}
    >
      {transcript.messages.map(msg => (
        <MessageBubble key={msg.id} msg={msg} />
      ))}

      {isStreaming && liveEvents.length > 0 && (
        <LiveStreamView events={liveEvents} statusLabel={statusLabel} />
      )}

      {isStreaming && liveEvents.length === 0 && (
        <div className="flex justify-start">
          <div className="bg-white/85 rounded-2xl border border-slate-200/70 shadow-sm shadow-slate-200/40 px-4 py-3 flex items-center gap-2.5">
            <StatusPulse label="running" />
          </div>
        </div>
      )}
    </div>
  )
}
