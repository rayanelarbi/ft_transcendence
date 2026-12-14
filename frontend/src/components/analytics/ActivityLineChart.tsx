import { useTranslation } from 'react-i18next'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AnalyticsDay } from '../../services/analyticsApi'
import ChartLegend from './ChartLegend'
import { ACTIVITY_SERIES, axisTick, chartColors, seriesColors, tooltipProps } from './chartTheme'
import { formatDay } from './format'

// actions per day (the time is in another chart, so we keep one y axis)
type Props = {
  days: AnalyticsDay[]
  hidden: Record<string, boolean>
  onToggle: (key: string) => void
}

function ActivityLineChart({ days, hidden, onToggle }: Props) {
  const { t, i18n } = useTranslation()
  const series = ACTIVITY_SERIES.map((key, index) => ({
    key,
    label: t(`analytics.series.${key}`),
    color: seriesColors[index],
  }))

  return (
    <>
      <ChartLegend items={series} hidden={hidden} onToggle={onToggle} />
      <div data-chart="activity" className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={days} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="day"
              tick={axisTick}
              stroke={chartColors.grid}
              tickFormatter={(day: string) => formatDay(day, i18n.language)}
              minTickGap={24}
            />
            <YAxis tick={axisTick} stroke={chartColors.grid} allowDecimals={false} />
            <Tooltip
              {...tooltipProps}
              labelFormatter={(day) =>
                formatDay(String(day), i18n.language, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })
              }
            />
            {series.map(
              ({ key, label, color }) =>
                !hidden[key] && (
                  <Line
                    key={key}
                    type="linear"
                    dataKey={key}
                    name={label}
                    stroke={color}
                    strokeWidth={2}
                    dot={days.length <= 31 ? { r: 3, strokeWidth: 0, fill: color } : false}
                    activeDot={{ r: 5, stroke: chartColors.surface, strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                ),
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

export default ActivityLineChart
