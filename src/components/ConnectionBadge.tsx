// src/components/ConnectionBadge.tsx
import { useGatewayStore } from '../store'

const STATUS_CONFIG = {
  connected:    { dot: 'bg-green-500',                    label: 'Connected' },
  connecting:   { dot: 'bg-yellow-500 animate-pulse',     label: 'Connecting…' },
  disconnected: { dot: 'bg-gray-500',                     label: 'Disconnected' },
  error:        { dot: 'bg-red-500',                      label: 'Error' },
} as const

export function ConnectionBadge() {
  const status = useGatewayStore(s => s.connectionStatus)
  const { dot, label } = STATUS_CONFIG[status]
  return (
    <div className="flex items-center gap-2 px-4 py-3 text-xs text-gray-500 border-t border-gray-800">
      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
      {label}
    </div>
  )
}
