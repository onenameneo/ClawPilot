import { useChannels } from '../hooks/useChannels'

const STATUS_STYLES: Record<string, string> = {
  connected:    'text-emerald-600',
  disconnected: 'text-gray-400',
  error:        'text-red-500',
  unknown:      'text-amber-500',
}

export function Channels() {
  const { data: channels, isLoading, error, refetch } = useChannels()

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold font-heading text-gray-900">Channels</h1>
        <button
          onClick={() => void refetch()}
          className="text-xs text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1 hover:bg-gray-50 transition-all duration-200 cursor-pointer"
        >
          Refresh
        </button>
      </div>

      {isLoading && <p className="text-gray-400 text-sm">Loading channels…</p>}
      {error && (
        <p className="text-red-500 text-sm">
          Failed to load channels: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {channels && channels.length === 0 && (
        <p className="text-gray-400 text-sm">No channels configured.</p>
      )}

      {channels && channels.length > 0 && (
        <div className="space-y-2">
          {channels.map(ch => (
            <div
              key={ch.id}
              className="bg-white rounded-xl shadow-sm border border-gray-200/60 px-5 py-4 flex items-center gap-4 hover:shadow-md transition-all duration-200"
            >
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate text-gray-800">{ch.name}</div>
                <div className="text-xs text-gray-400 capitalize">{ch.type}</div>
              </div>
              <div className={`text-sm font-medium shrink-0 ${STATUS_STYLES[ch.status] ?? 'text-gray-400'}`}>
                {ch.status}
              </div>
              {ch.lastMessageAt && (
                <div className="text-xs text-gray-400 shrink-0">
                  {new Date(ch.lastMessageAt).toLocaleTimeString()}
                </div>
              )}
              {ch.error && (
                <div className="text-xs text-red-500 max-w-48 truncate" title={ch.error}>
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
