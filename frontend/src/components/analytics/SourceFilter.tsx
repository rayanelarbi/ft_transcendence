import { Monitor, Sprout } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Source } from "../../services/analyticsApi";

type Props = {
  sources: Source[];
  onChange: (sources: Source[]) => void;
};

const SOURCES = [
  { source: "app", icon: Sprout, labelKey: "analytics.filters.app" },
  { source: "intra", icon: Monitor, labelKey: "analytics.filters.intra" },
] as const;

// peerly, 42, or both (can't unselect both)
function SourceFilter({ sources, onChange }: Props) {
  const { t } = useTranslation();

  const toggle = (source: Source) => {
    if (!sources.includes(source))
      onChange([...sources, source]);
    else if (sources.length > 1)
      onChange(sources.filter((s) => s !== source));
  };

  return (
    <div className="join" role="group" aria-label={t("analytics.filters.sources")}>
      {SOURCES.map(({ source, icon: Icon, labelKey }) => {
        const active = sources.includes(source);
        return (
          <button
            key={source}
            type="button"
            aria-pressed={active}
            className={`btn btn-sm join-item gap-2 ${active ? "btn-primary" : "btn-ghost border-base-content/15"}`}
            onClick={() => toggle(source)}
          >
            <Icon aria-hidden="true" className="size-4" />
            {t(labelKey)}
          </button>
        );
      })}
    </div>
  );
}

export default SourceFilter;
