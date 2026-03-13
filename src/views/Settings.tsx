import { useTranslation } from 'react-i18next'
import { useGatewayStore } from '../store'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export function Settings() {
  const { t } = useTranslation()
  const connectionStatus = useGatewayStore(s => s.connectionStatus)
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ ok: boolean; version: string }>('/health'),
    refetchInterval: 10_000,
  })

  return (
    <div className="page-wrap max-w-3xl">
      <div>
        <h1 className="page-title">{t('settings.title')}</h1>
        <p className="page-subtitle mt-1">{t('settings.subtitle')}</p>
      </div>

      <div className="space-y-4">
        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">{t('settings.backendStatus')}</p>
          <p className="text-sm">
            {health?.ok ? (
              <span className="text-emerald-600 font-medium">{t('settings.connected', { version: health.version })}</span>
            ) : (
              <span className="text-rose-500 font-medium">{t('settings.notReachable')}</span>
            )}
          </p>
        </div>

        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">{t('settings.gatewayStatus')}</p>
          <p className="text-sm">
            <span className={
              connectionStatus === 'connected' ? 'text-emerald-600 font-medium' :
              connectionStatus === 'error' ? 'text-rose-500 font-medium' :
              'text-amber-500 font-medium'
            }>
              {t('connection.' + connectionStatus)}
            </span>
          </p>
        </div>

        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-1">{t('settings.architecture')}</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {t('settings.archDescription')}{' '}
            <code className="text-slate-700 bg-red-50 px-1.5 rounded">~/.openclaw/openclaw.json</code>
          </p>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            {t('settings.frontendNote')}
          </p>
        </div>
      </div>
    </div>
  )
}
