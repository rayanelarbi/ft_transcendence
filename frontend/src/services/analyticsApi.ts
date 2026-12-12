import Conf from '../config'
import { refreshSession } from '../api/auth'
import { ApiError, apiRequest } from './http'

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
  messagesSent: number | null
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
    messagesSent: number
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

export function getAnalytics(filters: Filters, signal?: AbortSignal) {
  return apiRequest<AnalyticsReport>(`/analytics/me?${query(filters)}`, { signal })
}

// not apiRequest here, we get a file back and not json
export async function downloadCsv(filters: Filters, lang: string) {
  const url = `${Conf.BACKEND_URL}/analytics/me/export.csv?${query(filters)}&lang=${lang}`
  let res = await fetch(url, { credentials: 'include' })
  if (res.status === 401 && await refreshSession())
    res = await fetch(url, { credentials: 'include' })
  if (!res.ok)
    throw new ApiError(res.status)

  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = `peerly-activity-${filters.from}-${filters.to}.csv`
  link.click()
  // revoked right away, Firefox and Safari can cancel the download (same as the PDF)
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
