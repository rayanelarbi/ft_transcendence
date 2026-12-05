import Conf from '../config'
import { refreshSession } from '../api/auth'
import { UserApiError } from './userApi'

// same as backend/src/schema/analytics.ts

export type Source = 'app' | 'intra'

export type Filters = {
  from: string
  to: string
  sources: Source[]
}

// null = source not selected
export type AnalyticsDay = {
  day: string
  minutesOnline: number | null
  logins: number | null
  tasksCompleted: number | null
  friendsAdded: number | null
  logtimeMinutes: number | null
}

export type AnalyticsReport = {
  from: string
  to: string
  sources: Source[]
  days: AnalyticsDay[]
  correctionPoints: { at: string; sum: number; total: number; reason: string }[]
  totals: {
    minutesOnline: number
    logins: number
    tasksCompleted: number
    friendsAdded: number
    logtimeMinutes: number
    activeDays: number
    correctionPointsEarned: number
    correctionPointsSpent: number
  }
  breakdown: { key: string; value: number }[]
  insights: {
    longestStreak: number
    activeDaysRatio: number
    bestWeekday: number | null // 1 = monday ... 7 = sunday
    changes: {
      minutesOnline: number | null
      tasksCompleted: number | null
      logtimeMinutes: number | null
    }
  }
}

function query(filters: Filters) {
  return `from=${filters.from}&to=${filters.to}&sources=${filters.sources.join(',')}`
}

// fetch + retry once after renewing the session (the access token only lasts 15 min)
async function get(url: string, signal?: AbortSignal) {
  let res = await fetch(url, { credentials: 'include', signal })
  if (res.status === 401 && await refreshSession())
    res = await fetch(url, { credentials: 'include', signal })
  if (!res.ok)
    throw new UserApiError(res.status)
  return res
}

export async function getAnalytics(filters: Filters, signal?: AbortSignal) {
  const res = await get(`${Conf.BACKEND_URL}/analytics/me?${query(filters)}`, signal)
  return await res.json() as AnalyticsReport
}

export async function downloadCsv(filters: Filters, lang: string) {
  const res = await get(`${Conf.BACKEND_URL}/analytics/me/export.csv?${query(filters)}&lang=${lang}`)

  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = `peerly-activity-${filters.from}-${filters.to}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
