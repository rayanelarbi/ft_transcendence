import { useTranslation } from "react-i18next";
import { addDays, formatDay } from "./format";

const PRESETS = [7, 30, 90] as const;

type Range = { from: string; to: string };

type Props = {
  range: Range;
  today: string;
  onChange: (range: Range) => void;
};

// 7 / 30 / 90 days buttons + 2 date inputs.
// The inputs are in the browser language, so we also write the dates in the app language next to them.
function DateRangeFilter({ range, today, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const longDate = { day: "numeric", month: "short", year: "numeric" } as const;

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("analytics.filters.period")}>
      <div className="join">
        {PRESETS.map((days) => {
          const from = addDays(today, -(days - 1));
          const active = range.from === from && range.to === today;
          return (
            <button
              key={days}
              type="button"
              aria-pressed={active}
              className={`btn btn-sm join-item ${active ? "btn-primary" : "btn-ghost border-base-content/15"}`}
              onClick={() => onChange({ from, to: today })}
            >
              {t("analytics.filters.lastDays", { count: days })}
            </button>
          );
        })}
      </div>

      <label className="sr-only" htmlFor="analytics-from">{t("analytics.filters.from")}</label>
      <input
        id="analytics-from"
        type="date"
        className="input input-sm w-40"
        value={range.from}
        max={range.to}
        onChange={(event) => event.target.value && onChange({ ...range, from: event.target.value })}
      />
      <span className="text-sm text-base-content/55" aria-hidden="true">→</span>
      <label className="sr-only" htmlFor="analytics-to">{t("analytics.filters.to")}</label>
      <input
        id="analytics-to"
        type="date"
        className="input input-sm w-40"
        value={range.to}
        min={range.from}
        max={today}
        onChange={(event) => event.target.value && onChange({ ...range, to: event.target.value })}
      />

      <span className="text-sm text-base-content/55">
        {t("analytics.filters.range", {
          from: formatDay(range.from, i18n.language, longDate),
          to: formatDay(range.to, i18n.language, longDate),
        })}
      </span>
    </div>
  );
}

export default DateRangeFilter;
