import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import ChartLegend from './ChartLegend'
import { chartColors, tooltipProps } from './chartTheme'

export type DonutSlice = { key: string; label: string; value: number; color: string }

// used for the 2 pie charts
function DonutChart({ slices, chartId }: { slices: DonutSlice[]; chartId: string }) {
  const visible = slices.filter((slice) => slice.value > 0)

  return (
    <>
      <div data-chart={chartId} className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={visible}
              dataKey="value"
              nameKey="label"
              innerRadius="58%"
              outerRadius="88%"
              stroke={chartColors.surface}
              strokeWidth={2}
              isAnimationActive={false}
            >
              {visible.map((slice) => (
                <Cell key={slice.key} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip {...tooltipProps} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend
        items={slices.map(({ key, label, color, value }) => ({ key, label, color, value }))}
      />
    </>
  )
}

export default DonutChart
