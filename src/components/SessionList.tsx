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
    <div className="flex flex-col h-full border-r border-slate-200/70 w-72 shrink-0 bg-white/35">
      <div className="p-3 border-b border-slate-200/70">
        <input
          className="soft-input"
          placeholder="Search sessions…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="text-slate-500 text-sm p-4">No sessions found.</p>
        )}
        {filtered.map(s => (
          <button
            key={s.key}
            onClick={() => onSelect(s.id)}
            className={`w-full text-left px-4 py-3 border-b border-slate-200/70 hover:bg-white/65 transition-all duration-200 cursor-pointer ${
              (activeId === s.id || activeId === s.key) ? 'bg-red-50/70 border-l-2 border-l-red-500 pl-3.5' : ''
            }`}
          >
            <div className="text-sm font-medium truncate text-slate-900">
              {s.label ?? s.id.slice(0, 20) + '…'}
            </div>
            {s.lastMessageAt && (
              <div className="text-xs text-slate-500 mt-0.5">
                {new Date(s.lastMessageAt).toLocaleString()}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
