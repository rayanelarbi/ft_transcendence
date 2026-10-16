import { useTranslation } from "react-i18next";
import { supportedLanguages, type SupportedLanguage } from "../i18n/config";

const languageLabels: Record<SupportedLanguage, string> = {
  en: "EN",
  fr: "FR",
  es: "ES",
};

// LanguageSwitcher component
function LanguageSwitcher() {
  const { i18n, t } = useTranslation(); // Hooks into the i18n instance and t translation function for the key
  const activeLanguage = i18n.resolvedLanguage?.split("-")[0] ?? "en";

  const changeLanguage = (language: SupportedLanguage) => {
    void i18n.changeLanguage(language);
  };

  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">{t("language.selectorLabel")}</span>
      <select
        aria-label={t("language.selectorLabel")}
        className="select select-sm border-primary/30 bg-base-100 text-base-content focus:border-primary focus:outline-primary"
        value={activeLanguage} // Set the value of the select to the active language
        onChange={
          (event) => changeLanguage(event.target.value as SupportedLanguage) // Cast the value to SupportedLanguage type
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
