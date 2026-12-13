import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import PeerlyLogo from '../components/PeerlyLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import LegalDocument from '../components/LegalDocument'
import type { LegalKind } from '../i18n/legal'

export default function Legal({ kind }: { kind: LegalKind }) {
  const { t } = useTranslation()
  const isPrivacy = kind === 'privacy'
  const title = isPrivacy ? t('legal.privacy') : t('legal.terms')

  return (
    <div className="min-h-dvh bg-base-100 text-base-content p-6 sm:p-12">
      <header className="mx-auto flex max-w-3xl items-center justify-between pb-8 border-b border-base-300">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-8 w-8">
            <PeerlyLogo />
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
        <LegalDocument kind={kind} />
      </main>
    </div>
  )
}
