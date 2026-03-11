import { useGatewayStore } from '../store'
import { Wifi, WifiOff, Loader2, AlertCircle } from 'lucide-react'

const STATUS_CONFIG = {
  connected:    { dot: 'bg-emerald-500', icon: Wifi,       label: 'Connected',    textClass: 'text-emerald-600' },
  connecting:   { dot: 'bg-amber-500 animate-pulse', icon: Loader2, label: 'Connecting…', textClass: 'text-amber-600' },
  disconnected: { dot: 'bg-gray-400',   icon: WifiOff,    label: 'Disconnected', textClass: 'text-gray-400' },
  error:        { dot: 'bg-red-500',    icon: AlertCircle, label: 'Error',       textClass: 'text-red-500' },
} as const

export function ConnectionBadge() {
  const status = useGatewayStore(s => s.connectionStatus)
  const { dot, icon: Icon, label, textClass } = STATUS_CONFIG[status]
  return (
    <div className={`flex items-center gap-2.5 px-5 py-3 text-xs border-t border-gray-100 ${textClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
      <Icon size={13} strokeWidth={1.8} className={status === 'connecting' ? 'animate-spin' : ''} />
      <span className="font-medium">{label}</span>
    </div>
  )
}
