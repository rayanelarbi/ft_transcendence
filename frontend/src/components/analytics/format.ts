import type { AnalyticsDay } from '../../services/analyticsApi'

// new Date('2026-12-04') would be midnight UTC, we want local midnight
export function parseDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function toDayKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(day: string, days: number) {
  const date = parseDay(day)
  date.setDate(date.getDate() + days)
  return toDayKey(date)
}

export function formatDay(day: string, language: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return parseDay(day).toLocaleDateString(language, options)
}

// 45 -> "45 min", 125 -> "2 h 05"
export function formatDuration(minutes: number) {
  if (minutes < 60)
    return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

export function formatHours(minutes: number, language: string) {
  return `${(minutes / 60).toLocaleString(language, { maximumFractionDigits: 1 })} h`
}

// monday of that week
export function weekStart(day: string) {
  const date = parseDay(day)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return toDayKey(date)
}

// 1 bar per day up to a month, then 1 per week (otherwise bars are way too thin)
export function timeBuckets(days: AnalyticsDay[]) {
  const weekly = days.length > 31
  const buckets = new Map<string, { start: string; minutesOnline: number | null; logtimeMinutes: number | null }>()
  for (const day of days) {
    const start = weekly ? weekStart(day.day) : day.day
    const bucket = buckets.get(start) ?? { start, minutesOnline: null, logtimeMinutes: null }
    if (day.minutesOnline !== null) bucket.minutesOnline = (bucket.minutesOnline ?? 0) + day.minutesOnline
    if (day.logtimeMinutes !== null) bucket.logtimeMinutes = (bucket.logtimeMinutes ?? 0) + day.logtimeMinutes
    buckets.set(start, bucket)
  }
  return { weekly, buckets: [...buckets.values()] }
}
