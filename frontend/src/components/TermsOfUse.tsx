import { useTranslation } from "react-i18next";
import { legalContent } from '../pages/legalContent.ts'

// function PrivacyPolicy() {
//     const { i18n } = useTranslation();

//     const language = i18n.resolvedLanguage || i18n.language;

//     if (language.toLowerCase().startsWith("fr")) {
//         return <TermsOfUseFR />;
//     }
//     if (language.startsWith("es")) {
//         return <TermsOfUseES />;
//     }

//     return <TermsOfUseENG />;
// }

function TermsOfUse() {
    const { i18n } = useTranslation()

    const language = (i18n.resolvedLanguage || i18n.language || 'en')
        .toLowerCase()
        .split('-')[0] as 'en' | 'fr' | 'es'

    const content = legalContent[language] ?? legalContent.en
    const document = content.terms

    return (
        <div className="space-y-5 text-sm leading-7">
            <p className="text-gray-500">
                {document.meta}
            </p>

            <div className="rounded-lg bg-base-200 p-4 text-base-content/70">
                {document.notice}
            </div>

            {document.sections.map((section, index) => (
                <section key={index}>
                    <h3 className="mb-2 text-lg font-bold">
                        {index + 1}. {section.heading}
                    </h3>

                    {section.intro && (
                        <p className="mb-2">
                            {section.intro}
                        </p>
                    )}

                    {section.body && (
                        <p className="whitespace-pre-line">
                            {section.body}
                        </p>
                    )}

                    {section.items && (
                        <ul className="list-disc space-y-1 pl-6">
                            {section.items.map((item, itemIndex) => (
                                <li key={itemIndex}>
                                    {item}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            ))}

            <section>
                <h3 className="text-lg font-bold">
                    {document.contactLabel}
                </h3>
                <p>{document.contactText}</p>
            </section>
        </div>
    )
}

export default TermsOfUse;