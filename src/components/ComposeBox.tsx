import { useState } from 'react'
import { intent } from '../lib/api'

interface Props {
  sessionKey: string
  onSent?: (message: string) => void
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
    try {
      await intent('chat.send', {
        sessionKey,
        message: trimmed,
        idempotencyKey: crypto.randomUUID(),
      })
      setText('')
      onSent?.(trimmed)
    } catch (e) {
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
    <div className="border-t border-gray-200/60 p-3">
      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
      <div className="flex gap-2 items-end">
        <textarea
          className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-red-400 focus:ring-1 focus:ring-red-400/30"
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
          className="bg-red-600 hover:bg-red-700 active:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer"
        >
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
