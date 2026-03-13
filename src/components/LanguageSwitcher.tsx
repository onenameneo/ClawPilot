import { useTranslation } from 'react-i18next'
import { useGatewayStore } from '../store'
import { Languages } from 'lucide-react'

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const locale = useGatewayStore(s => s.locale)
  const setLocale = useGatewayStore(s => s.setLocale)

  const toggle = () => setLocale(locale === 'zh' ? 'en' : 'zh')

  return (
    <button
      type="button"
      onClick={toggle}
      title={t('lang.tooltip')}
      className={`flex items-center border-t border-slate-200/70 bg-white/35 text-xs text-slate-600 transition-all duration-200 hover:text-slate-800 hover:bg-white/55 cursor-pointer ${
        compact ? 'justify-center gap-1.5 px-2 py-2.5' : 'gap-2 px-5 py-2.5'
      }`}
    >
      <Languages size={13} strokeWidth={1.8} />
      {!compact && <span className="font-medium">{t('lang.label')}</span>}
    </button>
  )
}
