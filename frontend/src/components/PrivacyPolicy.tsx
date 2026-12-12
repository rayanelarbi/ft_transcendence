
import { useTranslation } from "react-i18next";

import PrivacyPolicyEN from "../i18n/PrivacyPolicy_eng";
import PrivacyPolicyFR from "../i18n/PrivacyPolicy_fr";
import PrivacyPolicyES from "../i18n/PrivacyPolicy_es";

function PrivacyPolicy() {
    const { i18n } = useTranslation();

    const language = i18n.resolvedLanguage || i18n.language;

    if (language.toLowerCase().startsWith("fr")) {
        return <PrivacyPolicyFR />;
    }
    if (language.startsWith("es")) {
        return <PrivacyPolicyES />;
    }

    return <PrivacyPolicyEN />;
}

export default PrivacyPolicy;
