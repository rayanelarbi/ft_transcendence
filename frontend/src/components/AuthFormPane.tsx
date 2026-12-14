import { type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import PeerlyLogo from './PeerlyLogo'
import LanguageSwitcher from './LanguageSwitcher'

// Text behind form
const watermarkRows = Array.from({ length: 10 }, (_, row) => row)

function AuthFormPane({ children }: { children: ReactNode }) {
  const { t } = useTranslation()

  return (
    <div id="bgLeft" className="peer-form-pane relative h-full overflow-hidden">
      <div className="peer-watermark" aria-hidden="true">
        {watermarkRows.map((row) => (
          <span key={row}>PEERLY</span>
        ))}
      </div>
      {/* Logo and language */}
      <div className="relative z-10 flex h-full flex-col overflow-y-auto overscroll-contain px-6 py-8 lg:px-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div id="logo" className="h-7 w-7 lg:h-9 lg:w-9 2xl:h-10 2xl:w-10">
              <PeerlyLogo />
            </div>
            <span className="wordmark text-[15px] leading-none">Peerly</span>
          </div>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto my-auto w-full max-w-[380px] py-12">{children}</div>
        {/* mobile legal footer */}
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-base-content/55 lg:hidden">
          <span>{t('legal.copyright')}</span>
          <Link to="/privacy" className="peer-link peer-legal-link">
            {t('legal.privacy')}
          </Link>
          <Link to="/terms" className="peer-link peer-legal-link">
            {t('legal.terms')}
          </Link>
        </footer>
      </div>
    </div>
  )
}

export default AuthFormPane
