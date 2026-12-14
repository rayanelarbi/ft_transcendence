import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './translations/en'
import es from './translations/es'
import fr from './translations/fr'

export const supportedLanguages = ['en', 'fr', 'es'] as const
export type SupportedLanguage = (typeof supportedLanguages)[number]

const languageStorageKey = 'peerly-language'

const isSupportedLanguage = (language: string): language is SupportedLanguage =>
  supportedLanguages.includes(language as SupportedLanguage)

// fr-FR -> fr | es-419 -> es ---- Makes it simpler, avoid the regional part
const normalizeLanguage = (language: string): string => language.split('-')[0]

const savedLanguage = localStorage.getItem(languageStorageKey)
// Language selection : 1 localStorage (was set by user) | 2 Browser language | 3 English
const browserLanguage = normalizeLanguage(navigator.languages?.[0] ?? navigator.language)
const initialLanguage =
  savedLanguage && isSupportedLanguage(savedLanguage)
    ? savedLanguage
    : isSupportedLanguage(browserLanguage)
      ? browserLanguage
      : 'en'

// The language the emails will use
export function currentLanguage(): SupportedLanguage {
  const language = normalizeLanguage(i18n.resolvedLanguage ?? 'en')
  return isSupportedLanguage(language) ? language : 'en'
}

i18n.on('languageChanged', (language) => {
  const normalizedLanguage = normalizeLanguage(language)

  if (!isSupportedLanguage(normalizedLanguage)) {
    return
  }

  document.documentElement.lang = normalizedLanguage
  localStorage.setItem(languageStorageKey, normalizedLanguage)
})

void i18n.use(initReactI18next).init({
  resources: { en, fr, es },
  lng: initialLanguage,
  fallbackLng: 'en',
  supportedLngs: supportedLanguages,
  load: 'languageOnly',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
