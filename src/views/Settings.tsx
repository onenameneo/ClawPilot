import { useTranslation } from 'react-i18next'
import { useGatewayStore } from '../store'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useApprovalPolicy } from '../hooks/useApprovals'

export function Settings() {
  const { t } = useTranslation()
  const connectionStatus = useGatewayStore(s => s.connectionStatus)
  const { data: approvalData } = useApprovalPolicy()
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

        {/* Approval Policy */}
        <div className="panel-card p-5">
          <p className="text-xs text-slate-500 font-medium mb-3">{t('settings.approvals')}</p>
          {approvalData?.mode && (
            <div className="mb-3">
              <span className="text-xs text-slate-600">{t('settings.approvalMode')}: </span>
              <span className="text-xs font-medium text-slate-900">{approvalData.mode}</span>
            </div>
          )}
          {approvalData?.rules && approvalData.rules.length > 0 ? (
            <div className="space-y-2">
              {approvalData.rules.map(rule => (
                <div key={rule.id} className="flex items-center gap-3 text-xs py-1.5 border-b border-slate-50 last:border-0">
                  <code className="font-mono text-slate-700 bg-slate-50 px-2 py-0.5 rounded flex-1 truncate">{rule.pattern}</code>
                  <span className={`px-2 py-0.5 rounded-full font-medium text-[10px] ${
                    rule.action === 'allow' ? 'bg-emerald-100 text-emerald-700' :
                    rule.action === 'deny' ? 'bg-rose-100 text-rose-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>
                    {rule.action}
                  </span>
                  {rule.description && <span className="text-slate-400 truncate max-w-32">{rule.description}</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">{t('settings.noRules')}</p>
          )}
        </div>
      </div>
    </div>
  )
}
