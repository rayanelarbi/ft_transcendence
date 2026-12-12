import {
  AtSign,
  Eye,
  KeyRound,
  Languages,
  LogOut,
  Mail,
  MonitorSmartphone,
  Pencil,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AuthApiError, logoutApi, logoutOtherSessionsApi } from "../api/auth";
import LanguageSwitcher from "../components/LanguageSwitcher";
import UserAvatar from "../components/UserAvatar";
import BlockedUsersList from "../components/settings/BlockedUsersList";
import ChangeEmailDialog from "../components/settings/ChangeEmailDialog";
import ChangePasswordDialog from "../components/settings/ChangePasswordDialog";
import DeleteAccountDialog from "../components/settings/DeleteAccountDialog";
import PrivacyPolicy from "../components/PrivacyPolicy";
import TermsOfUse from "../components/TermsOfUse";
import TwoFactorDialog from "../components/settings/TwoFactorDialog";
import { getTwoFactorStatusApi, type TwoFactorStatus } from "../api/twoFactor";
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
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isEmailDialogOpen, setIsEmailDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [legalPage, setLegalPage] = useState<"privacy" | "terms" | null>(null);
  const [isTwoFactorDialogOpen, setIsTwoFactorDialogOpen] = useState(false);
  // null while loading or when it could not be read
  const [twoFactor, setTwoFactor] = useState<TwoFactorStatus | null>(null);
  const [twoFactorKey, setTwoFactorKey] = useState(0);
  const [otherSessions, setOtherSessions] = useState<
    "idle" | "pending" | "done" | "error"
  >("idle");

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

  useEffect(() => {
    let ignoreResult = false;
    getTwoFactorStatusApi()
      .then((status) => {
        if (!ignoreResult) setTwoFactor(status);
      })
      .catch(() => {
        if (!ignoreResult) setTwoFactor(null);
      });
    return () => {
      ignoreResult = true;
    };
  }, [reloadKey, twoFactorKey]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutApi();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const handleSignOutOthers = async () => {
    setOtherSessions("pending");
    try {
      await logoutOtherSessionsApi();
      setOtherSessions("done");
    } catch (error: unknown) {
      if (error instanceof AuthApiError && error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setOtherSessions("error");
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

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username;

  return (
    <div>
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
          <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center">
            <UserAvatar
              src={user.avatar}
              alt=""
              className="size-16 shrink-0 rounded-2xl bg-base-300 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xl font-semibold">{displayName}</p>
              <p className="flex items-center gap-1 truncate text-sm text-base-content/60">
                <AtSign aria-hidden="true" className="size-3.5 shrink-0" />
                {user.login42 ?? user.username}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/profile" className="btn btn-sm btn-primary btn-outline">
                <Pencil aria-hidden="true" className="size-4" />
                {t("settingsPage.actions.editProfile")}
              </Link>
              <Link
                to={`/users/${user.id}?preview`}
                className="btn btn-sm btn-ghost"
              >
                <Eye aria-hidden="true" className="size-4" />
                {t("settingsPage.actions.viewPublicProfile")}
              </Link>
            </div>
          </div>
          <SettingsRow
            icon={Mail}
            label={t("settingsPage.fields.email")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-primary btn-outline"
                onClick={() => setIsEmailDialogOpen(true)}
              >
                {t("settingsPage.actions.change")}
              </button>
            }
          >
            <span className="truncate font-semibold">{user.email}</span>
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
        </SettingsSection>

        <SettingsSection
          title={t("settingsPage.sections.security")}
          description={t("settingsPage.sections.securityDescription")}
        >
          <SettingsRow
            icon={KeyRound}
            label={t("settingsPage.fields.password")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-primary btn-outline"
                onClick={() => setIsPasswordDialogOpen(true)}
              >
                {t("settingsPage.actions.change")}
              </button>
            }
          >
            <span className="text-sm text-base-content/70">
              {t("settingsPage.values.passwordHint")}
            </span>
          </SettingsRow>
          <SettingsRow
            icon={Smartphone}
            label={t("twoFactor.settings.title")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-primary btn-outline"
                disabled={!twoFactor}
                onClick={() => setIsTwoFactorDialogOpen(true)}
              >
                {t("twoFactor.settings.manage")}
              </button>
            }
          >
            <span className="text-sm text-base-content/70">
              {!twoFactor
                ? t("status.loading")
                : twoFactor.totp && twoFactor.email
                  ? t("twoFactor.settings.summary.both")
                  : twoFactor.totp
                    ? t("twoFactor.settings.summary.totp")
                    : twoFactor.email
                      ? t("twoFactor.settings.summary.email")
                      : t("twoFactor.settings.summary.off")}
            </span>
          </SettingsRow>
          <SettingsRow
            icon={MonitorSmartphone}
            label={t("settingsPage.fields.otherSessions")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={otherSessions === "pending"}
                onClick={() => void handleSignOutOthers()}
              >
                {otherSessions === "pending" && (
                  <span
                    className="loading loading-spinner loading-xs"
                    aria-hidden="true"
                  />
                )}
                {t("settingsPage.actions.signOutOthers")}
              </button>
            }
          >
            <span
              role={otherSessions === "idle" ? undefined : "status"}
              className={`text-sm ${
                otherSessions === "error"
                  ? "text-error"
                  : otherSessions === "done"
                    ? "text-primary"
                    : "text-base-content/70"
              }`}
            >
              {otherSessions === "done"
                ? t("settingsPage.values.otherSessionsDone")
                : otherSessions === "error"
                  ? t("settingsPage.values.otherSessionsError")
                  : t("settingsPage.values.otherSessionsHint")}
            </span>
          </SettingsRow>
          <BlockedUsersList />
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
        </SettingsSection>


        <SettingsSection
          title={t("settingsPage.sections.legal")}
          description={t("settingsPage.sections.legalDescription")}
        >
          <SettingsRow
            icon={ShieldCheck}
            label={t("planner.termsOfUse")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-primary btn-outline"
                onClick={() => setLegalPage("terms")}
              >
                {t("settingsPage.actions.view")}
              </button>
            }
          />

          <SettingsRow
            icon={ShieldCheck}
            label={t("planner.privacyPolicy")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-primary btn-outline"
                onClick={() => setLegalPage("privacy")}
              >
                {t("settingsPage.actions.view")}
              </button>
            }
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

        <SettingsSection
          title={t("settingsPage.sections.danger")}
          description={t("settingsPage.sections.dangerDescription")}
          danger
        >
          <SettingsRow
            icon={Trash2}
            label={t("settingsPage.fields.deleteAccount")}
            danger
            action={
              <button
                type="button"
                className="btn btn-sm btn-error"
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                {t("settingsPage.actions.deleteAccount")}
              </button>
            }
          >
            <span className="text-sm text-base-content/70">
              {t("settingsPage.values.deleteAccountHint")}
            </span>
          </SettingsRow>
        </SettingsSection>
      </div>

      <ChangeEmailDialog
        open={isEmailDialogOpen}
        currentEmail={user.email}
        onClose={() => setIsEmailDialogOpen(false)}
      />
      <ChangePasswordDialog
        open={isPasswordDialogOpen}
        onClose={() => setIsPasswordDialogOpen(false)}
      />
      {twoFactor && (
        <TwoFactorDialog
          open={isTwoFactorDialogOpen}
          status={twoFactor}
          onClose={() => setIsTwoFactorDialogOpen(false)}
          onChange={() => setTwoFactorKey((key) => key + 1)}
        />
      )}
      <DeleteAccountDialog
        open={isDeleteDialogOpen}
        username={user.username}
        onClose={() => setIsDeleteDialogOpen(false)}
      />
    </main>

    <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
    
                <p className="text-sm text-gray-400">
                    © 2026 Peerly - {t("planner.allRightsReserved")}
                </p>
    
                <div className="flex gap-5 text-sm">
    
                    <button
                        type="button"
                        onClick={() => setLegalPage("privacy")}
                        className="hover:text-primary"
                    >
                        {t("planner.privacyPolicy")}
                    </button>
    
                    <button
                        type="button"
                        onClick={() => setLegalPage("terms")}
                        className="hover:text-primary"
                    >
                        {t("planner.termsOfUse")}
                    </button>
    
                </div>
            </div>
        </footer>
    
        {legalPage && (
            <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
    
                <div className="bg-base-100 text-base-content rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
    
                    <div className="flex justify-between items-center p-5 border-b">
    
                        <h2 className="text-xl font-bold">
                            {legalPage === "privacy"
                                ? t("planner.privacyPolicy")
                                : t("planner.termsOfUse")}
                        </h2>
    
                        <button
                            type="button"
                            onClick={() => setLegalPage(null)}
                            className="btn btn-ghost btn-sm"
                        >
                            ✕
                        </button>
    
                    </div>
    
                    <div className="p-6 overflow-y-auto">
    
                        {legalPage === "privacy" ? (
                            <PrivacyPolicy />
                        ) : (
                            <TermsOfUse />
                        )}
    
                    </div>
    
                </div>
            </div>
        )}
    </div>
  );
}

type SettingsSectionProps = {
  title: string;
  description: string;
  danger?: boolean;
  children: ReactNode;
};

function SettingsSection({ title, description, danger, children }: SettingsSectionProps) {
  return (
    <section
      className={`card border bg-base-200 ${
        danger ? "border-error/40" : "border-base-content/10"
      }`}
    >
      <div className="card-body gap-5 p-6 sm:p-8">
        <div>
          <h2 className={`card-title text-2xl ${danger ? "text-error" : ""}`}>
            {title}
          </h2>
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
  danger?: boolean;
};

function SettingsRow({ icon: Icon, label, children, action, danger }: SettingsRowProps) {
  return (
    <div className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div
        className={`rounded-xl p-3 ${
          danger ? "bg-error/10 text-error" : "bg-primary/10 text-primary"
        }`}
      >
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

export default Settings;
