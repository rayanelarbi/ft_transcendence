import { useTranslation } from "react-i18next";
import { peerly401 } from "../assets";
import ErrorPage from "../components/ErrorPage";

function UnauthorizedPage() {
  const { t } = useTranslation();

  return (
    <ErrorPage
      code="401"
      title={t("errors.unauthorized.title")}
      description={t("errors.unauthorized.description")}
      imageSrc={peerly401}
      imageAlt={t("errors.unauthorized.imageAlt")}
      actionLabel={t("errors.unauthorized.action")}
      actionTo="/"
    />
  );
}

export default UnauthorizedPage;
