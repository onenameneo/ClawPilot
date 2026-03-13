import { useTranslation } from 'react-i18next'
import { useChannels } from '../hooks/useChannels'

const STATUS_STYLES: Record<string, string> = {
  connected:    'text-emerald-600',
  disconnected: 'text-slate-500',
  error:        'text-rose-500',
  unknown:      'text-amber-500',
}

export function Channels() {
  const { t } = useTranslation()
  const { data: channels, isLoading, error, refetch } = useChannels()

  return (
    <div className="page-wrap">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">{t('channels.title')}</h1>
          <p className="page-subtitle mt-1">{t('channels.subtitle')}</p>
        </div>
        <button
          onClick={() => void refetch()}
          className="soft-btn-secondary"
        >
          {t('common.refresh')}
        </button>
      </div>

      {isLoading && <p className="text-slate-500 text-sm">{t('channels.loading')}</p>}
      {error && (
        <p className="text-rose-500 text-sm">
          {t('channels.loadFailed', { message: error instanceof Error ? error.message : String(error) })}
        </p>
      )}

      {channels && channels.length === 0 && (
        <p className="text-slate-500 text-sm">{t('channels.noChannels')}</p>
      )}

      {channels && channels.length > 0 && (
        <div className="space-y-3">
          {channels.map(ch => (
            <div
              key={ch.id}
              className="panel-card px-5 py-4 flex items-center gap-4 hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate text-slate-900">{ch.name}</div>
                <div className="text-xs text-slate-500 capitalize">{ch.type}</div>
              </div>
              <div className={`text-sm font-medium shrink-0 ${STATUS_STYLES[ch.status] ?? 'text-gray-400'}`}>
                {ch.status}
              </div>
              {ch.lastMessageAt && (
                <div className="text-xs text-slate-500 shrink-0">
                  {new Date(ch.lastMessageAt).toLocaleTimeString()}
                </div>
              )}
              {ch.error && (
                <div className="text-xs text-rose-500 max-w-48 truncate" title={ch.error}>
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
