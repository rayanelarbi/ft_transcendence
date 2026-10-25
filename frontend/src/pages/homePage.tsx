import { CircleCheckBig, GraduationCap, MapPin, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { peerlyIcon } from "../assets";
import AppHeader from "../components/AppHeader";

type HomeUser = {
  fullName: string;
  email: string;
  avatar: string;
  login42: string;
  campus: string;
  cursus: string;
  level: number;
  wallet: number;
  correctionPoints: number;
  location: string | null;
};

// Temporary data (until we fetch it from the backend)
const mockUser: HomeUser = {
  fullName: "Rayane Larbi",
  email: "rlarbi@student.42nice.fr",
  avatar: peerlyIcon,
  login42: "rlarbi",
  campus: "Nice",
  cursus: "42 Cursus",
  level: 7.42,
  wallet: 420,
  correctionPoints: 8,
  location: "e1r4p3",
};

function HomePage() {
  const { t } = useTranslation();
  const levelProgress = Math.round((mockUser.level % 1) * 100);

  const profileStats = [
    {
      label: t("home.profile.campus"),
      value: mockUser.campus,
      icon: MapPin,
    },
    {
      label: t("home.profile.cursus"),
      value: mockUser.cursus,
      icon: GraduationCap,
    },
    {
      label: t("home.profile.wallet"),
      value: `${mockUser.wallet} ₳`,
      icon: Wallet,
    },
    {
      label: t("home.profile.correctionPoints"),
      value: mockUser.correctionPoints.toString(),
      icon: CircleCheckBig,
    },
  ];

  return (
    <div className="min-h-dvh bg-base-100 text-base-content">
      <AppHeader />

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-8">
        <div className="space-y-6">
          <section>
            <p className="mb-1 text-sm font-semibold uppercase tracking-wider text-primary">
              {t("home.eyebrow")}
            </p>
            <h1 className="text-3xl sm:text-4xl">
              {t("home.welcome", { name: mockUser.login42 })}
            </h1>
            <p className="mt-2 text-base-content/60">{t("home.subtitle")}</p>
          </section>

          <section className="card overflow-hidden border border-primary/15 bg-base-200 shadow-xl">
            <div className="card-body gap-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="avatar">
                  <div className="size-24 rounded-2xl bg-base-300 p-2 ring-2 ring-primary/40">
                    <img
                      src={mockUser.avatar}
                      alt={t("home.profile.avatarAlt")}
                    />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="truncate text-2xl">{mockUser.fullName}</h2>
                    <span className="badge badge-primary">
                      @{mockUser.login42}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-base-content/60">
                    {mockUser.email}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <span
                      className="size-2.5 rounded-full bg-success"
                      aria-hidden="true"
                    />
                    <span>
                      {mockUser.location
                        ? t("home.profile.availableAt", {
                            location: mockUser.location,
                          })
                        : t("home.profile.unavailable")}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                  <span className="font-semibold">
                    {t("home.profile.level")}
                  </span>
                  <span className="text-primary">
                    {mockUser.level.toFixed(2)}
                  </span>
                </div>
                <progress
                  className="progress progress-primary w-full"
                  value={levelProgress}
                  max="100"
                  aria-label={t("home.profile.levelProgress")}
                />
              </div>
            </div>
          </section>

          <section aria-labelledby="profile-stats-title">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 id="profile-stats-title" className="text-2xl">
                {t("home.profile.title")}
              </h2>
              <span className="badge badge-outline badge-primary">42 API</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {profileStats.map(({ label, value, icon: Icon }) => (
                <article
                  key={label}
                  className="card border border-base-content/10 bg-base-200"
                >
                  <div className="card-body flex-row items-center gap-4 p-5">
                    <div className="rounded-xl bg-primary/10 p-3 text-primary">
                      <Icon aria-hidden="true" className="size-6" />
                    </div>
                    <div>
                      <p className="text-sm text-base-content/55">{label}</p>
                      <p className="text-lg font-bold">{value}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card border border-primary/15 bg-base-200">
            <div className="card-body p-5">
              <h2 className="card-title text-xl">{t("home.about.title")}</h2>
              <p className="text-sm leading-6 text-base-content/65">
                {t("home.about.description")}
              </p>
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}

export default HomePage;
