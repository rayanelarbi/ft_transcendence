import { CalendarCheck, CheckCircle2, Clock3, LogIn, Monitor, Scale, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnalyticsReport } from "../../services/analyticsApi";
import { formatDuration } from "./format";

function AnalyticsKpis({ report }: { report: AnalyticsReport }) {
  const { t } = useTranslation();
  const { totals } = report;
  const app = report.sources.includes("app");
  const intra = report.sources.includes("intra");
  const balance = totals.correctionPointsEarned - totals.correctionPointsSpent;

  const kpis = [
    ...(app
      ? [
        { icon: Clock3, color: "text-primary", value: formatDuration(totals.minutesOnline), label: t("analytics.kpis.online") },
        { icon: LogIn, color: "text-info", value: totals.logins, label: t("analytics.kpis.logins") },
        { icon: CheckCircle2, color: "text-success", value: totals.tasksCompleted, label: t("analytics.kpis.tasks") },
        { icon: UserPlus, color: "text-secondary", value: totals.friendsAdded, label: t("analytics.kpis.friends") },
      ]
      : []),
    ...(intra
      ? [
        { icon: Monitor, color: "text-info", value: formatDuration(totals.logtimeMinutes), label: t("analytics.kpis.logtime") },
        { icon: Scale, color: "text-warning", value: balance > 0 ? `+${balance}` : balance, label: t("analytics.kpis.correctionPoints") },
      ]
      : []),
    {
      icon: CalendarCheck,
      color: "text-primary",
      value: `${totals.activeDays}/${report.days.length}`,
      label: t("analytics.kpis.activeDays"),
    },
  ];

  return (
    <section className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3" aria-label={t("analytics.kpis.label")}>
      {kpis.map(({ icon: Icon, color, value, label }) => (
        <article key={label} className="rounded-2xl border border-base-content/10 bg-base-200 p-4">
          <Icon aria-hidden="true" className={`mb-2 size-5 ${color}`} />
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-base-content/55">{label}</p>
        </article>
      ))}
    </section>
  );
}

export default AnalyticsKpis;
