import { useChannels } from '../hooks/useChannels'

const STATUS_STYLES: Record<string, string> = {
  connected:    'text-green-400',
  disconnected: 'text-gray-500',
  error:        'text-red-400',
  unknown:      'text-yellow-400',
}

export function Channels() {
  const { data: channels, isLoading, error, refetch } = useChannels()

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Channels</h1>
        <button
          onClick={() => void refetch()}
          className="text-xs text-gray-400 hover:text-gray-200 border border-gray-700 rounded px-2.5 py-1 transition-colors"
        >
          Refresh
        </button>
      </div>

      {isLoading && <p className="text-gray-400 text-sm">Loading channels…</p>}
      {error && (
        <p className="text-red-400 text-sm">
          Failed to load channels: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {channels && channels.length === 0 && (
        <p className="text-gray-500 text-sm">No channels configured.</p>
      )}

      {channels && channels.length > 0 && (
        <div className="space-y-2">
          {channels.map(ch => (
            <div
              key={ch.id}
              className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{ch.name}</div>
                <div className="text-xs text-gray-500 capitalize">{ch.type}</div>
              </div>
              <div className={`text-sm font-medium shrink-0 ${STATUS_STYLES[ch.status] ?? 'text-gray-400'}`}>
                {ch.status}
              </div>
              {ch.lastMessageAt && (
                <div className="text-xs text-gray-500 shrink-0">
                  {new Date(ch.lastMessageAt).toLocaleTimeString()}
                </div>
              )}
              {ch.error && (
                <div className="text-xs text-red-400 max-w-48 truncate" title={ch.error}>
                  {ch.error}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
