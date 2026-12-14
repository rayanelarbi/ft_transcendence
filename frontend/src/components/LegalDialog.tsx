import { useTranslation } from 'react-i18next'
import type { LegalKind } from '../i18n/legal'
import LegalDocument from './LegalDocument'

// The privacy policy or the terms over the current page; nothing when kind is null
export default function LegalDialog({
  kind,
  onClose,
}: {
  kind: LegalKind | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  if (!kind) return null

  const title = kind === 'privacy' ? t('legal.privacy') : t('legal.terms')

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-base-100 text-base-content rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col"
      >
        <div className="flex justify-between items-center p-5 border-b">
          <h2 className="text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-sm"
            aria-label={t('legal.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <LegalDocument kind={kind} />
        </div>
      </div>
    </div>
  )
}
