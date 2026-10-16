import { useTranslation } from "react-i18next";
import { ftIcon } from "../assets";
import Conf from "../config";

function IntraAuthButton() {
  const { t } = useTranslation();

  const handleIntraLogin = () => {
    window.location.assign(`${Conf.BACKEND_URL}/auth/intra`);
  };

  return (
    <button
      type="button"
      onClick={handleIntraLogin}
      className="btn btn-secondary"
    >
      <img src={ftIcon} alt="" aria-hidden="true" className="h-6 w-6" />
      {t("auth.login.intra")}
    </button>
  );
}

export default IntraAuthButton;
