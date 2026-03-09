import { useState } from 'react'
import { getWsClient } from '../lib/client'

interface Props {
  sessionId: string
  onSent?: () => void
}

export function ComposeBox({ sessionId, onSent }: Props) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    const client = getWsClient()
    if (!client) {
      setError('Not connected to gateway')
      return
    }
    setSending(true)
    setError(null)
    try {
      await client.call('chat', { sessionId, message: trimmed })
      setText('')
      onSent?.()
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
    <div className="border-t border-gray-800 p-3">
      {error && <p className="text-xs text-red-400 mb-2">{error}</p>}
      <div className="flex gap-2 items-end">
        <textarea
          className="flex-1 bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30"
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
          className="bg-orange-500 hover:bg-orange-600 active:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
        >
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
