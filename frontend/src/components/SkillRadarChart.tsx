import type { IntraSkill } from "../services/userApi";

type SkillRadarChartProps = {
  skills: IntraSkill[];
  title: string;
  description: string;
};

const CENTER = 180;
const RADIUS = 105;
const LABEL_RADIUS = 145;
const MAX_LEVEL = 20;

function pointAt(index: number, count: number, radius: number) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
  return {
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
  };
}

function polygonPoints(count: number, radius: number) {
  return Array.from({ length: count }, (_, index) => {
    const point = pointAt(index, count, radius);
    return `${point.x},${point.y}`;
  }).join(" ");
}

function wrapLabel(label: string, maximumLineLength = 16) {
  return label.split(" ").reduce<string[]>((lines, word) => {
    const lastLine = lines.at(-1);

    if (!lastLine || `${lastLine} ${word}`.length > maximumLineLength) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = `${lastLine} ${word}`;
    }

    return lines;
  }, []);
}

function SkillRadarChart({
  skills,
  title,
  description,
}: SkillRadarChartProps) {
  const displayedSkills = [...skills]
    .sort((first, second) => second.level - first.level)
    .slice(0, 6);

  if (displayedSkills.length < 3) return null;

  const dataPoints = displayedSkills
    .map((skill, index) => {
      const ratio = Math.min(Math.max(skill.level / MAX_LEVEL, 0), 1);
      const point = pointAt(index, displayedSkills.length, RADIUS * ratio);
      return `${point.x},${point.y}`;
    })
    .join(" ");

  return (
    <figure className="w-full">
      <svg
        viewBox="-45 -15 450 390"
        role="img"
        aria-labelledby="skill-radar-title skill-radar-description"
        className="mx-auto aspect-square w-full max-w-md overflow-visible"
      >
        <title id="skill-radar-title">{title}</title>
        <desc id="skill-radar-description">{description}</desc>

        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <polygon
            key={ratio}
            points={polygonPoints(displayedSkills.length, RADIUS * ratio)}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-base-content/15"
          />
        ))}

        {displayedSkills.map((skill, index) => {
          const end = pointAt(index, displayedSkills.length, RADIUS);
          return (
            <line
              key={skill.name}
              x1={CENTER}
              y1={CENTER}
              x2={end.x}
              y2={end.y}
              stroke="currentColor"
              strokeWidth="1"
              className="text-base-content/15"
            />
          );
        })}

        <polygon
          points={dataPoints}
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
          className="text-primary"
        />

        {displayedSkills.map((skill, index) => {
          const ratio = Math.min(Math.max(skill.level / MAX_LEVEL, 0), 1);
          const point = pointAt(index, displayedSkills.length, RADIUS * ratio);
          const label = pointAt(index, displayedSkills.length, LABEL_RADIUS);
          const textAnchor = label.x < CENTER - 8
            ? "end"
            : label.x > CENTER + 8
              ? "start"
              : "middle";
          const labelLines = wrapLabel(skill.name);
          const firstLineOffset = -((labelLines.length - 1) * 7);

          return (
            <g key={skill.name}>
              <circle
                cx={point.x}
                cy={point.y}
                r="4.5"
                fill="currentColor"
                className="text-primary"
              />
              <text
                x={label.x}
                y={label.y}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                fill="currentColor"
                className="text-[11px] font-semibold text-base-content"
              >
                {labelLines.map((line, lineIndex) => (
                  <tspan
                    key={line}
                    x={label.x}
                    dy={lineIndex === 0 ? firstLineOffset : 13}
                  >
                    {line}
                  </tspan>
                ))}
                <tspan x={label.x} dy="15" className="fill-primary">
                  {skill.level.toFixed(1)}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export default SkillRadarChart;
