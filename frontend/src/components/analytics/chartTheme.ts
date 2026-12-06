// theme colors (src/styles/default.css) in hex
export const chartColors = {
  surface: '#0D120F',
  surfaceRaised: '#141B16',
  text: '#EAF2EB',
  muted: '#878D88',
  grid: '#232825',
  success: '#4FD37B',
  warning: '#E9C04C',
  error: '#E8615C',
} as const

// always in this order: green, blue, pink, orange (ok for color blind people)
export const seriesColors = ['#3DAE63', '#338CED', '#D55BB8', '#E76624'] as const

export const axisTick = { fill: chartColors.muted, fontSize: 12 }

export const tooltipProps = {
  contentStyle: {
    background: chartColors.surfaceRaised,
    border: `1px solid ${chartColors.grid}`,
    borderRadius: 8,
    color: chartColors.text,
  },
  labelStyle: { color: chartColors.text, fontWeight: 700 },
  itemStyle: { color: chartColors.text },
  cursor: { stroke: chartColors.grid, fill: 'rgba(234, 242, 235, 0.05)' },
} as const
