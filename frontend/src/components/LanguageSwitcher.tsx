import { useId } from "react";
import { useTranslation } from "react-i18next";
import { supportedLanguages, type SupportedLanguage } from "../i18n/config";

const languageLabels: Record<SupportedLanguage, string> = {
  en: "EN",
  fr: "FR",
  es: "ES",
};

function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const selectId = useId();
  const activeLanguage = i18n.resolvedLanguage?.split("-")[0] ?? "en";

  const changeLanguage = (language: SupportedLanguage) => {
    void i18n.changeLanguage(language);
  };

  return (
    <label className="flex items-center gap-2" htmlFor={selectId}>
      <span className="sr-only">{t("language.selectorLabel")}</span>
      <select
        id={selectId}
        name="language"
        aria-label={t("language.selectorLabel")}
        className="select select-sm border-primary/30 bg-base-100 text-base-content focus:border-primary focus:outline-primary"
        value={activeLanguage}
        onChange={
          (event) => changeLanguage(event.target.value as SupportedLanguage)
        }
      >
        {supportedLanguages.map((language) => (
          <option key={language} value={language}>
            {languageLabels[language]}
          </option>
        ))}
      </select>
    </label>
  );
}

export default LanguageSwitcher;
