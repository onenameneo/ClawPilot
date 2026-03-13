import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Archive, RotateCcw } from 'lucide-react'
import type { Session } from '../types/openclaw'

export type SessionListView = 'chat' | 'task'

interface SessionViewCounts {
  chat: number
  task: number
}

interface Props {
  sessions: Session[]
  activeId: string | null
  onSelect: (id: string) => void
  onReset?: (session: Session) => void
  resettingKey?: string | null
  view: SessionListView
  counts: SessionViewCounts
  onViewChange: (view: SessionListView) => void
  hiddenCount?: number
  onRestoreHidden?: () => void
  hasMore?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
}

function categoryBadgeClass(category: Session['category']): string {
  if (category === 'task') return 'bg-amber-50 text-amber-700 border-amber-200'
  if (category === 'system') return 'bg-slate-100 text-slate-600 border-slate-300'
  return 'bg-emerald-50 text-emerald-700 border-emerald-200'
}

export function SessionList({
  sessions,
  activeId,
  onSelect,
  onReset,
  resettingKey,
  view,
  counts,
  onViewChange,
  hiddenCount = 0,
  onRestoreHidden,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
}: Props) {
  const { t, i18n } = useTranslation()
  const [search, setSearch] = useState('')
  const filtered = sessions.filter(s =>
    (s.label ?? s.id).toLowerCase().includes(search.toLowerCase())
  )

  function categoryLabel(category: Session['category']): string {
    if (category === 'task') return t('sessionList.task')
    if (category === 'system') return t('sessionList.system')
    return t('sessionList.chat')
  }

  function formatSessionTime(timestamp: string | undefined): string {
    if (!timestamp) return t('sessionList.noMessage')
    const date = new Date(timestamp)
    if (Number.isNaN(date.getTime())) return t('common.timeUnknown')
    const locale = i18n.language === 'zh' ? 'zh-CN' : 'en-US'
    return date.toLocaleString(locale, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="flex flex-col h-full border-r border-slate-200/70 w-80 shrink-0 bg-white/35">
      <div className="p-3 border-b border-slate-200/70">
        <input
          className="soft-input"
          placeholder={t('sessionList.search')}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100/80 p-1">
          {([
            { key: 'chat', label: t('sessionList.chat'), count: counts.chat },
            { key: 'task', label: t('sessionList.task'), count: counts.task },
          ] as const).map(item => {
            const active = item.key === view
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onViewChange(item.key)}
                aria-pressed={active}
                className={`h-9 rounded-lg text-xs font-medium cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 ${
                  active
                    ? 'bg-white text-red-700 border border-red-200 shadow-sm'
                    : 'text-slate-600 border border-transparent hover:text-slate-900 hover:bg-white/80'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>{item.label}</span>
                  <span className={`rounded-full px-1.5 py-0.5 leading-none ${
                    active ? 'bg-red-50 text-red-700' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {item.count}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200/80 bg-white/70 px-2.5 py-1.5">
          <span className="text-[11px] text-slate-600">{t('sessionList.hiddenCount', { count: hiddenCount })}</span>
          <button
            type="button"
            onClick={() => onRestoreHidden?.()}
            disabled={!onRestoreHidden || hiddenCount <= 0}
            className="text-[11px] font-medium text-slate-700 hover:text-slate-900 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('sessionList.restore')}
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="text-slate-500 text-sm p-4">{t('sessionList.noSessions')}</p>
        )}
        {filtered.map(s => {
          const selected = activeId === s.id || activeId === s.key
          return (
            <div
              key={s.key}
              className={`relative mx-2 my-1.5 rounded-xl border transition-all duration-200 ${
                selected
                  ? 'bg-white text-red-700 border-red-200 shadow-sm'
                  : 'bg-transparent border-transparent hover:bg-white/70 hover:border-slate-200/80 hover:shadow-[0_8px_20px_rgba(15,23,42,0.08)]'
              }`}
            >
              <button
                onClick={() => onSelect(s.id)}
                className="w-full min-w-0 min-h-[76px] text-left px-3 py-2.5 pr-14 rounded-xl transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`text-sm font-semibold leading-5 truncate ${selected ? 'text-red-700' : 'text-slate-900'}`}>
                    {s.label ?? s.id.slice(0, 20) + '…'}
                  </div>
                </div>
                <div className="text-xs leading-4 text-slate-500 mt-1">
                  {formatSessionTime(s.lastMessageAt)}
                </div>
              </button>
              <span className={`absolute right-2.5 top-2.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] leading-none font-medium ${categoryBadgeClass(s.category)}`}>
                {categoryLabel(s.category)}
              </span>
              {onReset && (
                <button
                  type="button"
                  onClick={() => onReset(s)}
                  disabled={resettingKey === s.key}
                  title={s.category === 'chat' ? t('sessionList.resetAndHide') : t('sessionList.hideRecord')}
                  className={`absolute bottom-2.5 right-2.5 h-9 w-9 inline-flex items-center justify-center rounded-lg cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 ${
                    selected
                      ? 'text-slate-500 hover:text-red-600 hover:bg-red-100/70'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-white/80'
                  }`}
                  aria-label={s.category === 'chat' ? t('sessionList.resetAndHide') : t('sessionList.hideRecord')}
                >
                  {s.category === 'chat' ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          )
        })}
        {hasMore && (
          <div className="p-3">
            <button
              type="button"
              onClick={() => onLoadMore?.()}
              disabled={loadingMore || !onLoadMore}
              className="w-full h-10 rounded-lg border border-slate-200 bg-white/70 text-sm text-slate-700 hover:bg-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loadingMore ? t('sessionList.loadingMore') : t('sessionList.loadMore')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
