import {
  BarChart3,
  CheckCircle2,
  Clock3,
  Gauge,
  GraduationCap,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { IntraProject, IntraStats } from "../services/userApi";
import SkillRadarChart from "./SkillRadarChart";

type IntraStatsDashboardProps = {
  stats: IntraStats | null;
  hasIntraAccount: boolean;
};

function projectStatus(project: IntraProject) {
  if (project.validated === true) return "passed";
  if (project.validated === false && project.finalMark !== null) return "failed";
  return "inProgress";
}

function IntraStatsDashboard({
  stats,
  hasIntraAccount,
}: IntraStatsDashboardProps) {
  const { t } = useTranslation();

  if (!stats) {
    return (
      <section className="card border border-primary/15 bg-base-200">
        <div className="card-body items-center p-6 text-center">
          <div className="rounded-2xl bg-primary/10 p-4 text-primary">
            <BarChart3 aria-hidden="true" className="size-8" />
          </div>
          <h2 className="card-title mt-2 text-xl">
            {t("home.analytics.title")}
          </h2>
          <p className="text-sm leading-6 text-base-content/65">
            {hasIntraAccount
              ? t("home.analytics.syncNeeded")
              : t("home.analytics.peerlyOnly")}
          </p>
        </div>
      </section>
    );
  }

  const summary = [
    {
      label: t("home.analytics.summary.passed"),
      value: stats.summary.passed,
      icon: CheckCircle2,
      color: "text-success",
    },
    {
      label: t("home.analytics.summary.failed"),
      value: stats.summary.failed,
      icon: XCircle,
      color: "text-error",
    },
    {
      label: t("home.analytics.summary.inProgress"),
      value: stats.summary.inProgress,
      icon: Clock3,
      color: "text-warning",
    },
    {
      label: t("home.analytics.summary.average"),
      value: stats.summary.averageMark ?? "—",
      icon: Gauge,
      color: "text-primary",
    },
  ];

  return (
    <section className="space-y-5" aria-labelledby="intra-analytics-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="intra-analytics-title" className="text-2xl">
            {t("home.analytics.title")}
          </h2>
          <p className="mt-1 text-sm text-base-content/55">
            {stats.cursus ?? t("home.profile.notAvailable")}
          </p>
        </div>
        {stats.level !== null && (
          <span className="badge badge-primary h-auto max-w-full gap-1 px-4 py-1 wrap-anywhere">
            <GraduationCap aria-hidden="true" className="size-3.5" />
            {t("home.analytics.level", { level: stats.level.toFixed(2) })}
          </span>
        )}
      </div>

      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label={t("home.analytics.projectSummary")}
      >
        {summary.map(({ label, value, icon: Icon, color }) => (
          <article
            key={label}
            className="rounded-2xl border border-base-content/10 bg-base-200 p-4"
          >
            <Icon aria-hidden="true" className={`mb-2 size-5 ${color}`} />
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-base-content/55">{label}</p>
          </article>
        ))}
      </section>

      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <section className="card border border-primary/15 bg-base-200 lg:h-[34rem]">
          <div className="card-body gap-3 p-5 sm:p-6">
            <h3 className="card-title text-xl">{t("home.analytics.skills")}</h3>
            <div className="flex min-h-0 flex-1 items-center justify-center">
              {stats.skills.length >= 3 ? (
                <SkillRadarChart
                  skills={stats.skills}
                  title={t("home.analytics.radarTitle")}
                  description={t("home.analytics.radarDescription")}
                />
              ) : (
                <p className="py-8 text-center text-sm text-base-content/55">
                  {t("home.analytics.noSkills")}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="card border border-primary/15 bg-base-200 lg:h-[34rem]">
          <div className="card-body min-h-0 gap-3 p-5 sm:p-6">
            <h3 className="card-title text-xl">{t("home.analytics.projects")}</h3>
            {stats.projects.length === 0 ? (
              <p className="text-sm text-base-content/55">
                {t("home.analytics.noProjects")}
              </p>
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-base-content/10 overflow-y-auto pr-2">
                {stats.projects.map((project) => {
                  const status = projectStatus(project);
                  return (
                    <li
                      key={project.projectId}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold wrap-anywhere">{project.name}</p>
                        <p className="text-xs text-base-content/50">
                          {t(`home.analytics.status.${status}`)}
                        </p>
                      </div>
                      <span
                        className={`badge badge-sm ${
                          status === "passed"
                            ? "badge-success"
                            : status === "failed"
                              ? "badge-error"
                              : "badge-warning"
                        }`}
                      >
                        {project.finalMark ?? "—"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

export default IntraStatsDashboard;
