import { useTranslation } from 'react-i18next'
import { useGatewayStore } from '../store'
import { Wifi, WifiOff, Loader2, AlertCircle } from 'lucide-react'

const STATUS_CONFIG = {
  connected:    { dot: 'bg-emerald-500', icon: Wifi,       labelKey: 'connection.connected',    textClass: 'text-emerald-600' },
  connecting:   { dot: 'bg-amber-500 animate-pulse', icon: Loader2, labelKey: 'connection.connecting', textClass: 'text-amber-600' },
  disconnected: { dot: 'bg-slate-300', icon: WifiOff,    labelKey: 'connection.disconnected', textClass: 'text-slate-500' },
  error:        { dot: 'bg-rose-500',   icon: AlertCircle, labelKey: 'connection.error',       textClass: 'text-rose-500' },
} as const

export function ConnectionBadge({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const status = useGatewayStore(s => s.connectionStatus)
  const { dot, icon: Icon, labelKey, textClass } = STATUS_CONFIG[status]
  const label = t(labelKey)
  return (
    <div
      className={`flex items-center border-t border-slate-200/70 bg-white/35 text-xs transition-all duration-300 ${textClass} ${
        compact ? 'justify-center gap-2 px-2 py-3' : 'gap-2.5 px-5 py-3'
      }`}
      title={compact ? label : undefined}
      aria-label={t('connection.status', { label })}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
      <Icon size={13} strokeWidth={1.8} className={status === 'connecting' ? 'animate-spin' : ''} />
      {!compact && <span className="font-medium">{label}</span>}
    </div>
  )
}
