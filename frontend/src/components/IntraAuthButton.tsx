import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ftIcon } from "../assets";
import Conf from "../config";

function IntraAuthButton({ disabled = false }: { disabled?: boolean }) {
	const { t } = useTranslation();
	const [isRedirecting, setIsRedirecting] = useState(false);

	const handleIntraLogin = () => {
		setIsRedirecting(true);
		window.location.assign(`${Conf.BACKEND_URL}/auth/intra`);
	};

  return (
    <button
      type="button"
      onClick={handleIntraLogin}
      disabled={disabled || isRedirecting}
      className="btn btn-secondary"
    >
      {isRedirecting && <span className="loading loading-spinner" aria-hidden="true" />}
      {!isRedirecting && <img src={ftIcon} alt="" aria-hidden="true" className="h-6 w-6" />}
      {isRedirecting ? t("auth.status.loading") : t("auth.login.intra")}
    </button>
  );
}

export default IntraAuthButton;
