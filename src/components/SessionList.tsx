import { useState } from 'react'
import type { Session } from '../types/openclaw'

interface Props {
  sessions: Session[]
  activeId: string | null
  onSelect: (id: string) => void
}

export function SessionList({ sessions, activeId, onSelect }: Props) {
  const [search, setSearch] = useState('')
  const filtered = sessions.filter(s =>
    (s.label ?? s.id).toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col h-full border-r border-gray-800 w-64 shrink-0">
      <div className="p-3 border-b border-gray-800">
        <input
          className="w-full bg-gray-800 border border-gray-700 rounded px-2.5 py-1.5 text-sm placeholder-gray-600 focus:outline-none focus:border-orange-500"
          placeholder="Search sessions…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="text-gray-500 text-sm p-4">No sessions found.</p>
        )}
        {filtered.map(s => (
          <button
            key={s.id}
            onClick={() => onSelect(s.id)}
            className={`w-full text-left px-4 py-3 border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors ${
              activeId === s.id ? 'bg-orange-500/10 border-l-2 border-l-orange-500 pl-3.5' : ''
            }`}
          >
            <div className="text-sm font-medium truncate">
              {s.label ?? s.id.slice(0, 20) + '…'}
            </div>
            {s.lastMessageAt && (
              <div className="text-xs text-gray-500 mt-0.5">
                {new Date(s.lastMessageAt).toLocaleString()}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
