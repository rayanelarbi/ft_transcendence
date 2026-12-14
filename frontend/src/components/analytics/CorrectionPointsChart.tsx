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
import type { AnalyticsReport } from '../../services/analyticsApi'
import { axisTick, chartColors, seriesColors, tooltipProps } from './chartTheme'

type Point = AnalyticsReport['correctionPoints'][number] & { time: number }

function CorrectionTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload: Point }[]
}) {
  const { t, i18n } = useTranslation()
  const point = active ? payload?.[0]?.payload : undefined
  if (!point) return null

  return (
    <div style={tooltipProps.contentStyle} className="px-3 py-2 text-sm">
      <p className="font-bold">
        {new Date(point.at).toLocaleString(i18n.language, {
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </p>
      <p>
        {t('analytics.charts.balance', { total: point.total })} (
        {point.sum > 0 ? `+${point.sum}` : point.sum})
      </p>
      {point.reason && <p className="text-base-content/60">{point.reason}</p>}
    </div>
  )
}

// steps because the balance only moves when something happens
function CorrectionPointsChart({ points }: { points: AnalyticsReport['correctionPoints'] }) {
  const { i18n } = useTranslation()
  const rows = points.map((point) => ({ ...point, time: new Date(point.at).getTime() }))

  return (
    <div data-chart="correction-points" className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tick={axisTick}
            stroke={chartColors.grid}
            tickFormatter={(time: number) =>
              new Date(time).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })
            }
            minTickGap={24}
          />
          <YAxis tick={axisTick} stroke={chartColors.grid} allowDecimals={false} />
          <Tooltip content={<CorrectionTooltip />} cursor={tooltipProps.cursor} />
          <Line
            type="stepAfter"
            dataKey="total"
            stroke={seriesColors[1]}
            strokeWidth={2}
            dot={{ r: 3, strokeWidth: 0, fill: seriesColors[1] }}
            activeDot={{ r: 5, stroke: chartColors.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default CorrectionPointsChart
