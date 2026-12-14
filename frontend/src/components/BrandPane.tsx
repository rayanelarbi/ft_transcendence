import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyDefaultLogo, peerlyForgotMascot, peerlyRegisterMascot } from '../assets'

// mascots
const mascots = {
  login: peerlyDefaultLogo,
  register: peerlyRegisterMascot,
  forgot: peerlyForgotMascot,
}

type BrandPaneProps = {
  variant?: keyof typeof mascots
}

function BrandPane({ variant = 'login' }: BrandPaneProps) {
  const { t } = useTranslation()

  return (
    // For responsiveness, remove the brand panel on portrait mode
    <aside
      id="bgRight"
      className="peer-brand relative hidden overflow-hidden lg:block"
      aria-label={t('brand.tagline')}
    >
      <div className="relative flex size-full flex-col px-12 pb-6 pt-12">
        <div className="relative z-10 max-w-[1200px]">
          <h2 className="peer-slogan" id="slogan1">
            <span className="block">{t('auth.login.sloganLine1')}</span>
            <span className="block" id="slogan3">
              <Trans
                i18nKey="auth.login.sloganLine2"
                components={{ accent: <span className="peer-brand-accent" /> }}
              />
            </span>
          </h2>
        </div>
        <div className="peer-brand-stage">
          <div className="peer-brand-figure">
            <span className="peer-brand-glow" aria-hidden="true" />
            <span className="peer-brand-ring peer-brand-ring-1" aria-hidden="true" />
            <span className="peer-brand-ring peer-brand-ring-2" aria-hidden="true" />
            <span className="peer-brand-ground" aria-hidden="true" />
            <span className="peer-brand-spark peer-brand-spark-1" aria-hidden="true" />
            <span className="peer-brand-spark peer-brand-spark-2" aria-hidden="true" />
            <span className="peer-brand-spark peer-brand-spark-3" aria-hidden="true" />
            <span className="peer-brand-spark peer-brand-spark-4" aria-hidden="true" />
            <span className="peer-brand-spark peer-brand-spark-5" aria-hidden="true" />
            <span className="peer-brand-diamond" aria-hidden="true" />
            <img
              id="pear"
              src={mascots[variant]}
              alt={t('brand.illustrationAlt')}
              className="peer-brand-mascot pointer-events-none"
            />
          </div>
        </div>
        {/* legal stuff shows here in desktop mode ("landscape") */}
        <footer className="peer-brand-footer">
          <span>{t('legal.copyright')}</span>
          <Link to="/privacy">{t('legal.privacy')}</Link>
          <Link to="/terms">{t('legal.terms')}</Link>
        </footer>
      </div>
    </aside>
  )
}

export default BrandPane
