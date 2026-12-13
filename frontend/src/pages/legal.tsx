import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import PeerLogo from '../components/pearLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import { supportedLanguages, type SupportedLanguage } from '../i18n/config'
import { legalContent } from './legalContent'

export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, i18n } = useTranslation()
  const isPrivacy = kind === 'privacy'
  const title = isPrivacy ? t('legal.privacy') : t('legal.terms')

  const language = (i18n.resolvedLanguage ?? 'en').split('-')[0]
  const content =
    legalContent[
      supportedLanguages.includes(language as SupportedLanguage)
        ? (language as SupportedLanguage)
        : 'en'
    ][kind]

  return (
    <div className="min-h-dvh bg-base-100 text-base-content p-6 sm:p-12">
      <header className="mx-auto flex max-w-3xl items-center justify-between pb-8 border-b border-base-300">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-8 w-8">
            <PeerLogo />
          </div>
          <span className="wordmark text-[16px]">Peerly</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/" className="peer-link text-sm">
            ← {t('auth.register.backToLogin')}
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl py-8">
        <h1 className="peer-auth-title text-3xl mb-2">{title}</h1>
        <p className="text-sm text-base-content/60">ft_transcendence • Peerly • {content.meta}</p>
        <p role="note" className="peer-alert mt-4 mb-8 border border-base-300 bg-base-200 text-sm">
          {content.notice}
        </p>

        <div className="flex flex-col gap-6">
          {content.sections.map((section, index) => (
            <section
              key={section.heading}
              className="peer-card p-6 border border-base-300 rounded-lg"
            >
              <h2 className="font-semibold text-lg mb-2 text-primary">
                {index + 1}. {section.heading}
              </h2>
              {section.intro && (
                <p className="mb-2 text-sm leading-relaxed text-base-content/80">{section.intro}</p>
              )}
              {section.items && (
                <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-base-content/80">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {section.body && (
                <p
                  className={`text-sm leading-relaxed text-base-content/80 ${section.items ? 'mt-3' : ''}`}
                >
                  {section.body}
                </p>
              )}
            </section>
          ))}

          <section className="peer-card p-6 border border-base-300 rounded-lg">
            <h2 className="font-semibold text-lg mb-2 text-primary">{content.contactLabel}</h2>
            <p className="text-sm leading-relaxed text-base-content/80">{content.contactText}</p>
          </section>
        </div>
      </main>
    </div>
  )
}
