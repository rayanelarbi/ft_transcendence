import { useTranslation } from "react-i18next";

import TermsOfUseENG from "../i18n/TermsOfUse_eng";
import TermsOfUseFR from "../i18n/TermsOfUse_fr";
import TermsOfUseES from "../i18n/TermsOfUse_es";

function PrivacyPolicy() {
    const { i18n } = useTranslation();

    const language = i18n.resolvedLanguage || i18n.language;

    if (language.toLowerCase().startsWith("fr")) {
        return <TermsOfUseFR />;
    }
    if (language.startsWith("es")) {
        return <TermsOfUseES />;
    }

    return <TermsOfUseENG />;
}

export default PrivacyPolicy;