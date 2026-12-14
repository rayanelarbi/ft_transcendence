import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AnalyticsDay } from '../../services/analyticsApi'
import ChartLegend from './ChartLegend'
import { axisTick, chartColors, seriesColors, tooltipProps } from './chartTheme'
import { formatDay, formatDuration, timeBuckets } from './format'

// hours on peerly + at the cluster
function TimeBarChart({ days }: { days: AnalyticsDay[] }) {
  const { t, i18n } = useTranslation()
  const { weekly, buckets } = timeBuckets(days)
  const hours = buckets.map((bucket) => ({
    start: bucket.start,
    minutesOnline: bucket.minutesOnline === null ? null : bucket.minutesOnline / 60,
    logtimeMinutes: bucket.logtimeMinutes === null ? null : bucket.logtimeMinutes / 60,
  }))
  const series = [
    { key: 'minutesOnline', label: t('analytics.series.minutesOnline'), color: seriesColors[0] },
    { key: 'logtimeMinutes', label: t('analytics.series.logtimeMinutes'), color: seriesColors[1] },
  ].filter(({ key }) => days.some((day) => day[key as keyof AnalyticsDay] !== null))
  const label = (start: string) =>
    weekly
      ? t('analytics.charts.weekOf', { day: formatDay(start, i18n.language) })
      : formatDay(start, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      {series.length > 1 && <ChartLegend items={series} />}
      <div data-chart="time" className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={hours} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} barGap={2}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="start"
              tick={axisTick}
              stroke={chartColors.grid}
              tickFormatter={(start: string) => formatDay(start, i18n.language)}
              minTickGap={16}
            />
            <YAxis tick={axisTick} stroke={chartColors.grid} unit=" h" allowDecimals={false} />
            <Tooltip
              {...tooltipProps}
              labelFormatter={(start) => label(String(start))}
              formatter={(value, name) => [formatDuration(Math.round(Number(value) * 60)), name]}
            />
            {series.map(({ key, label: name, color }) => (
              <Bar
                key={key}
                dataKey={key}
                name={name}
                fill={color}
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

export default TimeBarChart
