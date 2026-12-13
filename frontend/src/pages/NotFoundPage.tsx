import { useTranslation } from "react-i18next";
import { peerlyNoUser } from "../assets";
import ErrorPage from "../components/ErrorPage";

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <ErrorPage
      code="404"
      title={t("errors.notFound.title")}
      description={t("errors.notFound.description")}
      imageSrc={peerlyNoUser}
      imageAlt=""
      actionLabel={t("errors.notFound.action")}
      actionTo="/"
    />
  );
}
