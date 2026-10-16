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

const savedLanguage = localStorage.getItem(languageStorageKey)
const initialLanguage =
  savedLanguage && isSupportedLanguage(savedLanguage) ? savedLanguage : 'en'

i18n.on('languageChanged', (language) => {
  const normalizedLanguage = language.split('-')[0]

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
