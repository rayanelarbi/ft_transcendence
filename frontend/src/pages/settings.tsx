import {
  AtSign,
  Bell,
  EyeOff,
  KeyRound,
  Languages,
  LockKeyhole,
  LogOut,
  Mail,
  Palette,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { logoutApi } from "../api/auth";
import LanguageSwitcher from "../components/LanguageSwitcher";
import {
  getCurrentUser,
  UserApiError,
  type CurrentUser,
} from "../services/userApi";

function Settings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let ignoreResult = false;

    getCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!ignoreResult) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (
          ignoreResult ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }

        if (error instanceof UserApiError && error.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        setHasError(true);
      })
      .finally(() => {
        if (!ignoreResult) setIsLoading(false);
      });

    return () => {
      ignoreResult = true;
      controller.abort();
    };
  }, [navigate, reloadKey]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutApi();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  if (isLoading) {
    return (
      <main className="flex min-h-[calc(100dvh-10rem)] items-center justify-center px-4">
        <div role="status" className="flex flex-col items-center gap-4">
          <span className="loading loading-spinner loading-lg text-primary" />
          <p className="text-base-content/65">{t("settingsPage.loading")}</p>
        </div>
      </main>
    );
  }

  if (hasError || !user) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div role="alert" className="alert alert-error flex-col items-start">
          <h1 className="text-xl">{t("settingsPage.error.title")}</h1>
          <p>{t("settingsPage.error.description")}</p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setIsLoading(true);
              setHasError(false);
              setReloadKey((key) => key + 1);
            }}
          >
            {t("settingsPage.error.retry")}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl">{t("settingsPage.title")}</h1>
        <p className="mt-2 text-base-content/60">
          {t("settingsPage.subtitle")}
        </p>
      </header>

      <div className="space-y-6">
        <SettingsSection
          title={t("settingsPage.sections.account")}
          description={t("settingsPage.sections.accountDescription")}
        >
          <SettingsRow icon={Mail} label={t("settingsPage.fields.email")}>
            <span className="truncate font-semibold">{user.email}</span>
          </SettingsRow>
          <SettingsRow icon={AtSign} label={t("settingsPage.fields.username")}>
            <span className="truncate font-semibold">
              @{user.login42 ?? user.username}
            </span>
          </SettingsRow>
          <SettingsRow
            icon={ShieldCheck}
            label={t("settingsPage.fields.authentication")}
          >
            <span className="truncate font-semibold">
              {user.login42
                ? t("settingsPage.values.intraAuthentication")
                : t("settingsPage.values.peerlyAuthentication")}
            </span>
          </SettingsRow>
          <div className="pt-4">
            <Link to="/profile" className="btn btn-sm btn-primary btn-outline">
              <Pencil aria-hidden="true" className="size-4" />
              {t("settingsPage.actions.editProfile")}
            </Link>
          </div>
        </SettingsSection>

        <SettingsSection
          title={t("settingsPage.sections.security")}
          description={t("settingsPage.sections.securityDescription")}
        >
          {!user.login42 && (
            <SettingsRow
              icon={KeyRound}
              label={t("settingsPage.fields.password")}
              action={<ComingSoon />}
            />
          )}
          <SettingsRow
            icon={LockKeyhole}
            label={t("settingsPage.fields.twoFactor")}
            action={<ComingSoon />}
          />
          <SettingsRow
            icon={Trash2}
            label={t("settingsPage.fields.deleteAccount")}
            action={<ComingSoon />}
          />
        </SettingsSection>

        <SettingsSection
          title={t("settingsPage.sections.preferences")}
          description={t("settingsPage.sections.preferencesDescription")}
        >
          <SettingsRow
            icon={Languages}
            label={t("settingsPage.fields.language")}
            action={<LanguageSwitcher />}
          />
          <SettingsRow
            icon={Palette}
            label={t("settingsPage.fields.theme")}
            action={<ComingSoon />}
          />
          <SettingsRow
            icon={Bell}
            label={t("settingsPage.fields.notifications")}
            action={<ComingSoon />}
          />
          <SettingsRow
            icon={EyeOff}
            label={t("settingsPage.fields.privacy")}
            action={<ComingSoon />}
          />
        </SettingsSection>

        <SettingsSection
          title={t("settingsPage.sections.session")}
          description={t("settingsPage.sections.sessionDescription")}
        >
          <div>
            <button
              type="button"
              className="btn btn-error btn-outline btn-sm"
              disabled={isSigningOut}
              onClick={handleSignOut}
            >
              {isSigningOut ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <LogOut aria-hidden="true" className="size-4" />
              )}
              {t("settingsPage.actions.signOut")}
            </button>
          </div>
        </SettingsSection>
      </div>
    </main>
  );
}

type SettingsSectionProps = {
  title: string;
  description: string;
  children: ReactNode;
};

function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <section className="card border border-base-content/10 bg-base-200">
      <div className="card-body gap-5 p-6 sm:p-8">
        <div>
          <h2 className="card-title text-2xl">{title}</h2>
          <p className="mt-1 text-sm text-base-content/55">{description}</p>
        </div>
        <div className="divide-y divide-base-content/10">{children}</div>
      </div>
    </section>
  );
}

type SettingsRowProps = {
  icon: typeof Mail;
  label: string;
  children?: ReactNode;
  action?: ReactNode;
};

function SettingsRow({ icon: Icon, label, children, action }: SettingsRowProps) {
  return (
    <div className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div className="rounded-xl bg-primary/10 p-3 text-primary">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm text-base-content/55">{label}</span>
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function ComingSoon() {
  const { t } = useTranslation();

  return (
    <span className="badge badge-ghost badge-sm whitespace-nowrap">
      {t("settingsPage.comingSoon")}
    </span>
  );
}

export default Settings;
