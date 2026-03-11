import { useState } from 'react'
import { intent } from '../lib/api'

interface Props {
  sessionKey: string
  onSent?: (message: string) => void | (() => void)
}

export function ComposeBox({ sessionKey, onSent }: Props) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    setSending(true)
    setError(null)
    const rollback = onSent?.(trimmed)
    setText('')
    try {
      await intent('chat.send', {
        sessionKey,
        message: trimmed,
        idempotencyKey: crypto.randomUUID(),
      })
    } catch (e) {
      if (typeof rollback === 'function') {
        rollback()
      }
      setText(trimmed)
      setError(e instanceof Error ? e.message : 'Failed to send')
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void send()
    }
  }

  return (
    <div className="border-t border-slate-200/70 bg-white/35 p-3">
      {error && <p className="text-xs text-rose-500 mb-2">{error}</p>}
      <div className="flex gap-2 items-end">
        <textarea
          className="soft-input flex-1 resize-none"
          rows={2}
          placeholder="Send a message… (Enter to send, Shift+Enter for newline)"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
        />
        <button
          onClick={() => void send()}
          disabled={!text.trim() || sending}
          className="soft-btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
