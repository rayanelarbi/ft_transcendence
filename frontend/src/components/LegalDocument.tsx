import { useTranslation } from 'react-i18next'
import { legalText, type LegalKind } from '../i18n/legal'

// The privacy policy or the terms, in the current language. Shown on /privacy and /terms,
// and in the legal dialog of the app pages.
export default function LegalDocument({ kind }: { kind: LegalKind }) {
  const { i18n } = useTranslation()
  const content = legalText(kind, i18n.resolvedLanguage)

  return (
    <>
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
    </>
  )
}
