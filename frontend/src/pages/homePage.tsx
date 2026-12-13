import { AtSign, BadgeCheck, Hash, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import IntraStatsDashboard from "../components/IntraStatsDashboard";
import UserAvatar from "../components/UserAvatar";
import {
  getCurrentUser,
  getCurrentUser42Stats,
  UserApiError,
  type CurrentUser,
  type IntraStats,
} from "../services/userApi";
import PrivacyPolicy from "../components/PrivacyPolicy";
import TermsOfUse from "../components/TermsOfUse";


function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [intraStats, setIntraStats] = useState<IntraStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [legalPage, setLegalPage] = useState<"privacy" | "terms" | null>(null);


  useEffect(() => {
    const controller = new AbortController();
    let ignoreResult = false;

    const loadHome = async () => {
      const currentUser = await getCurrentUser(controller.signal);
      if (ignoreResult) return;

      if (!currentUser.registrationCompleted) {
        navigate("/register", { replace: true });
        return;
      }

      const stats = await getCurrentUser42Stats(controller.signal);
      if (ignoreResult) return;

      setUser(currentUser);
      setIntraStats(stats);
    };

    void loadHome()
      .catch((error: unknown) => {
        if (
          ignoreResult ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }

        if (error instanceof UserApiError && error.status === 401) {
          navigate("/401", { replace: true });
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

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-base-100 text-base-content">
        <main className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4">
          <div role="status" className="flex flex-col items-center gap-4">
            <span className="loading loading-spinner loading-lg text-primary" />
            <p className="text-base-content/65">{t("home.loading")}</p>
          </div>
        </main>
      </div>
    );
  }

  if (hasError || !user) {
    return (
      <div className="min-h-dvh bg-base-100 text-base-content">
        		<main className="mx-auto max-w-xl px-4 py-16">
        		  <div role="alert" className="alert alert-error flex-col items-start">
        		    <h1 className="text-xl">{t("home.error.title")}</h1>
        		    <p>{t("home.error.description")}</p>
        		    <button
        		      type="button"
        		      className="btn btn-sm"
        		      onClick={() => {
        		        setIsLoading(true);
        		        setHasError(false);
        		        setReloadKey((key) => key + 1);
        		      }}
        		    >
        		      {t("home.error.retry")}
        		    </button>
        		  </div>
        		</main>
      </div>
    );
  }

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username;
  const displayedLogin = user.login42 ?? user.username;
  const profileStats = [
    {
      label: t("home.profile.login42"),
      value: user.login42 ?? t("home.profile.notAvailable"),
      icon: AtSign,
    },
    {
      label: t("home.profile.id42"),
      value: user.id42?.toString() ?? t("home.profile.notAvailable"),
      icon: Hash,
    },
    {
      label: t("home.profile.username"),
      value: user.username,
      icon: UserRound,
    },
    {
      label: t("home.profile.accountStatus"),
      value: user.registrationCompleted
        ? t("home.profile.active")
        : t("home.profile.incomplete"),
      icon: BadgeCheck,
    },
  ];

  return (
    <div className="min-h-dvh bg-base-100 text-base-content">

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
          <section>
            <p className="mb-1 text-sm font-semibold uppercase tracking-wider text-primary">
              {t("home.eyebrow")}
            </p>
            <h1 className="text-3xl sm:text-4xl">
              {t("home.welcome")}
            </h1>
            <p className="mt-2 text-base-content/60">{t("home.subtitle")}</p>
          </section>

          <section className="card overflow-hidden border border-primary/15 bg-base-200 shadow-xl">
            <div className="card-body gap-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="avatar">
                  <div className="size-24 rounded-2xl bg-base-300 p-2 ring-2 ring-primary/40">
                    <UserAvatar
                      src={user.avatar}
                      alt={t("home.profile.avatarAlt")}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl wrap-anywhere">{displayName}</h2>
                    <span className="badge badge-primary h-auto max-w-full py-1 wrap-anywhere">
                      @{displayedLogin}
                    </span>
                  </div>
                  <p className="mt-1 wrap-anywhere text-base-content/60">
                    {user.email}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <span
                      className="size-2.5 rounded-full bg-success"
                      aria-hidden="true"
                    />
                    <span>{t("home.profile.authenticated")}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="profile-stats-title">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 id="profile-stats-title" className="text-2xl">
                {t("home.profile.title")}
              </h2>
              <span className="badge badge-outline badge-primary">Peerly</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {profileStats.map(({ label, value, icon: Icon }) => (
                <article
                  key={label}
                  className="card border border-base-content/10 bg-base-200"
                >
                  <div className="card-body flex-row items-center gap-4 p-5">
                    <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary">
                      <Icon aria-hidden="true" className="size-6" />
                    </div>
                    <div className="min-w-0 wrap-anywhere">
                      <p className="text-sm text-base-content/55">{label}</p>
                      <p className="text-lg font-bold">{value}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        <IntraStatsDashboard
          stats={intraStats}
          hasIntraAccount={user.login42 !== null}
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

export default HomePage;
