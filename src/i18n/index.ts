import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import zh from './zh'
import en from './en'

// Read persisted locale from localStorage (Zustand persist store)
function getPersistedLocale(): string {
  try {
    const raw = localStorage.getItem('claw-manager-config')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.state?.locale) return parsed.state.locale
    }
  } catch {
    // ignore
  }
  return 'zh'
}

i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: zh },
    en: { translation: en },
  },
  lng: getPersistedLocale(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
