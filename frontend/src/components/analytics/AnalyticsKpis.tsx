import { CalendarCheck, CheckCircle2, Clock3, LogIn, MessageCircle, Monitor, Scale, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnalyticsReport } from "../../services/analyticsApi";
import { kpiItems } from "./summary";

const ICONS = {
  online: { icon: Clock3, color: "text-primary" },
  logins: { icon: LogIn, color: "text-info" },
  tasks: { icon: CheckCircle2, color: "text-success" },
  friends: { icon: UserPlus, color: "text-secondary" },
  messages: { icon: MessageCircle, color: "text-accent" },
  logtime: { icon: Monitor, color: "text-info" },
  correctionPoints: { icon: Scale, color: "text-warning" },
  activeDays: { icon: CalendarCheck, color: "text-primary" },
};

function AnalyticsKpis({ report }: { report: AnalyticsReport }) {
  const { t } = useTranslation();

  return (
    <section className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3" aria-label={t("analytics.kpis.label")}>
      {kpiItems(report, t).map(({ key, value, label }) => {
        const { icon: Icon, color } = ICONS[key as keyof typeof ICONS];
        return (
          <article key={key} className="rounded-2xl border border-base-content/10 bg-base-200 p-4">
            <Icon aria-hidden="true" className={`mb-2 size-5 ${color}`} />
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-base-content/55">{label}</p>
          </article>
        );
      })}
    </section>
  );
}

export default AnalyticsKpis;
