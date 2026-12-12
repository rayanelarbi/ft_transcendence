import { useTranslation } from 'react-i18next'
import { legalContent } from '../pages/legalContent.ts'
// function PrivacyPolicy() {
//     return (
//         <div className="space-y-5 text-sm leading-7">

//             <p className="text-gray-500">
//                 Last updated: December 6, 2026
//             </p>

//             <section>
//                 <h3 className="font-bold text-lg">
//                     1. Introduction
//                 </h3>
//                 <p>
//                     Welcome to Peerly. Peerly is a collaborative
//                     planning application that allows users to
//                     create, manage, organize and share tasks.
//                     We respect your privacy and are committed
//                     to protecting your personal data.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                     2. Information We Collect
//                 </h3>
//                 <p>
//                     We may collect the following categories of information:
//                 </p>
//                 <p>
//                     2.1 Account Information
//                     Username.
//                     Authentication information necessary to access your account.
//                     Account-related information.
//                     2.2 User-Generated Content
//                     Tasks and task descriptions.
//                     Planning lists and their titles.
//                     Task statuses, deadlines and organizational information.
//                     Information shared with other users through collaboration features.
//                     2.3 Collaboration Information
//                     When you use collaborative features, we may process:

//                     Usernames of invited users.
//                     List access permissions.
//                     Task ownership information.
//                     Information about users collaborating on the same planning list.
//                     2.4 Technical Information
//                     We may collect certain technical information necessary for the operation and security of Peerly, such as session information, authentication cookies and technical logs.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                   3. How We Use Your Information
//                 </h3>
//                 <p>
//                     We use your information to:
//                     Create and manage user accounts.
//                     Provide access to Peerly's features.
//                     Save and synchronize planning lists and tasks.
//                     Enable collaboration between users.
//                     Manage access permissions.
//                     Maintain application security.
//                     Diagnose technical problems and improve the service.
//                     We do not intentionally collect personal information that is unnecessary for providing the service.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                     4. Data Sharing
//                 </h3>
//                 <p>
//                     Your information is not publicly accessible by default.
//                     However, when you share a planning list with another user, certain information becomes accessible according to the permissions you configure.
//                     Users with read access may view shared content. Users with modification access may modify permitted content.
//                     We do not sell your personal data to third parties.
//                     We may use technical service providers, such as hosting or infrastructure providers, when necessary to operate Peerly.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                     5. Data Storage and Security
//                 </h3>
//                 <p>
//                     We take reasonable technical and organizational measures to protect your information against unauthorized access, alteration, disclosure or destruction.
//                     However, no online service can guarantee absolute security.
//                     Your information is retained for as long as necessary to provide the service or comply with applicable legal obligations.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                    6. Cookies and Authentication
//                 </h3>
//                 <p>
//                    Peerly may use cookies or similar technologies to:
//                     Maintain authenticated sessions.
//                     Keep users logged in.
//                     Protect accounts and secure requests.
//                     Essential authentication cookies are necessary for the application to function properly.
//                     If additional non-essential cookies are introduced, appropriate consent mechanisms will be implemented where required by applicable law.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                    7. Your Privacy Rights
//                 </h3>
//                 <p>
//                     Depending on your location and applicable legislation, including the GDPR, you may have the right to:
//                     Access your personal data.
//                     Request correction of inaccurate information.
//                     Request deletion of your personal data.
//                     Request restriction of processing.
//                     Object to certain processing activities.
//                     Request data portability.
//                     Withdraw consent where processing is based on consent.
//                     Lodge a complaint with your local data protection authority.
//                     To exercise these rights, please contact us using the contact information provided below.
//                 </p>
//             </section>

//             <section>
//                 <h3 className="font-bold text-lg">
//                    8. Contact
//                 </h3>
//                 <p>
//                     For questions, requests or concerns regarding this Privacy Policy or your personal data, please contact:
                    
//                     Email: Pearly@contact.com

//                     Application: Peerly
//                 </p>
//             </section>


//         </div>
//     );
// }

function PrivacyPolicy() {
    const { i18n } = useTranslation()

    const language = (i18n.resolvedLanguage || i18n.language || 'en')
        .toLowerCase()
        .split('-')[0] as 'en' | 'fr' | 'es'

    const content = legalContent[language] ?? legalContent.en
    const document = content.privacy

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

export default PrivacyPolicy