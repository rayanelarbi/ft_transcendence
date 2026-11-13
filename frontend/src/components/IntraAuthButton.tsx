import { useState } from "react";
import { useTranslation } from "react-i18next";
import Conf from "../config";

function IntraAuthButton({ disabled = false }: { disabled?: boolean }) {
	const { t } = useTranslation();
	const [isRedirecting, setIsRedirecting] = useState(false);

	const handleIntraLogin = () => {
		setIsRedirecting(true);
		window.location.assign(`${Conf.BACKEND_URL}/auth/intra`);
	};

  // New Design
  return (
    <button
      type="button"
      onClick={handleIntraLogin}
      disabled={disabled || isRedirecting}
      className="peer-btn peer-btn-intra w-full"
    >
      {isRedirecting ? (
        <span className="peer-loading" aria-hidden="true" />
      ) : (
        <span className="peer-intra-chip" aria-hidden="true">
          <svg viewBox="0 -200 960 960" fill="currentColor" className="h-6 w-6">
            <polygon points="32,412.6 362.1,412.6 362.1,578 526.8,578 526.8,279.1 197.3,279.1 526.8,-51.1 362.1,-51.1 32,279.1" />
            <polygon points="597.9,114.2 762.7,-51.1 597.9,-51.1" />
            <polygon points="762.7,114.2 597.9,279.1 597.9,443.9 762.7,443.9 762.7,279.1 928,114.2 928,-51.1 762.7,-51.1" />
            <polygon points="928,279.1 762.7,443.9 928,443.9" />
          </svg>
        </span>
      )}
      {isRedirecting ? t("status.loading") : t("auth.login.intra")}
      {!isRedirecting && (
        <svg
          className="peer-intra-arrow"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      )}
    </button>
  );
}

export default IntraAuthButton;
