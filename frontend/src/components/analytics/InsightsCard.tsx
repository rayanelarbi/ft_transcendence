import { Lightbulb } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AnalyticsReport } from "../../services/analyticsApi";
import { addDays, formatDay } from "./format";

// 30 November 2026 is a Monday: + (n - 1) days gives the ISO weekday n
function weekdayName(isoWeekday: number, language: string) {
  return formatDay(addDays("2026-11-30", isoWeekday - 1), language, { weekday: "long" });
}

// Short sentences that read the report for the user (module "insights")
function InsightsCard({ report }: { report: AnalyticsReport }) {
  const { t, i18n } = useTranslation();
  const { insights, totals } = report;
  const sentences: string[] = [];

  if (totals.activeDays > 0) {
    sentences.push(t("analytics.insights.activeDays", { count: totals.activeDays, ratio: insights.activeDaysRatio }));
    sentences.push(t("analytics.insights.streak", { count: insights.longestStreak }));
  }
  if (insights.bestWeekday !== null)
    sentences.push(t("analytics.insights.bestWeekday", { day: weekdayName(insights.bestWeekday, i18n.language) }));

  for (const metric of ["minutesOnline", "tasksCompleted", "logtimeMinutes"] as const) {
    const change = insights.changes[metric];
    if (change === null) continue;
    const metricLabel = t(`analytics.insights.metrics.${metric}`);
    sentences.push(change === 0
      ? t("analytics.insights.same", { metric: metricLabel })
      : t(change > 0 ? "analytics.insights.up" : "analytics.insights.down", { metric: metricLabel, value: Math.abs(change) }));
  }

  if (report.correctionPoints.length > 0)
    sentences.push(t("analytics.insights.correctionPoints", {
      earned: totals.correctionPointsEarned,
      spent: totals.correctionPointsSpent,
    }));

  return (
    <section className="rounded-box bg-[#123A26] p-5" aria-labelledby="analytics-insights-title">
      <h2 id="analytics-insights-title" className="mb-2 flex items-center gap-2 text-lg text-accent">
        <Lightbulb aria-hidden="true" className="size-5" />
        {t("analytics.insights.title")}
      </h2>
      {sentences.length === 0 ? (
        <p className="text-sm text-base-content/70">{t("analytics.insights.empty")}</p>
      ) : (
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {sentences.map((sentence) => (
            <li key={sentence} className="before:mr-2 before:text-accent before:content-['•']">{sentence}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default InsightsCard;
