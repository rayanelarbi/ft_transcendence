import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { LegalKind } from '../i18n/legal'
import LegalDialog from './LegalDialog'

export default function AppFooter() {
  const { t } = useTranslation()
  const [legalPage, setLegalPage] = useState<LegalKind | null>(null)

  return (
    <>
      <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-gray-400">
            {t('legal.copyright')} - {t('legal.allRightsReserved')}
          </p>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => setLegalPage('privacy')}
              className="hover:text-primary"
            >
              {t('legal.privacy')}
            </button>
            <button
              type="button"
              onClick={() => setLegalPage('terms')}
              className="hover:text-primary"
            >
              {t('legal.terms')}
            </button>
          </div>
        </div>
      </footer>

      <LegalDialog kind={legalPage} onClose={() => setLegalPage(null)} />
    </>
  )
}
