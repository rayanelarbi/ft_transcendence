import type { TFunction } from 'i18next'
import type { AnalyticsReport } from '../../services/analyticsApi'
import { addDays, formatDay, formatDuration } from './format'

// used by the page and the PDF

export function kpiItems(report: AnalyticsReport, t: TFunction) {
  const { totals } = report
  const app = report.sources.includes('app')
  const intra = report.sources.includes('intra')
  const balance = totals.correctionPointsEarned - totals.correctionPointsSpent
  const item = (key: string, value: string | number) => ({
    key,
    value: String(value),
    label: t(`analytics.kpis.${key}`),
  })

  return [
    ...(app
      ? [
          item('online', formatDuration(totals.minutesOnline)),
          item('logins', totals.logins),
          item('tasks', totals.tasksCompleted),
          item('friends', totals.friendsAdded),
          item('messages', totals.messagesSent),
        ]
      : []),
    ...(intra
      ? [
          item('logtime', formatDuration(totals.logtimeMinutes)),
          item('correctionPoints', balance > 0 ? `+${balance}` : balance),
        ]
      : []),
    item('activeDays', `${totals.activeDays}/${report.days.length}`),
  ]
}

// 2026-11-30 is a monday, so +n-1 days gives the weekday n
export function weekdayName(weekday: number, language: string) {
  return formatDay(addDays('2026-11-30', weekday - 1), language, { weekday: 'long' })
}

// the little sentences of the "in short" card
export function insightSentences(report: AnalyticsReport, t: TFunction, language: string) {
  const { insights, totals } = report
  const sentences: string[] = []

  if (totals.activeDays > 0) {
    sentences.push(
      t('analytics.insights.activeDays', {
        count: totals.activeDays,
        ratio: insights.activeDaysRatio,
      }),
    )
    sentences.push(t('analytics.insights.streak', { count: insights.longestStreak }))
  }
  if (insights.bestWeekday !== null)
    sentences.push(
      t('analytics.insights.bestWeekday', { day: weekdayName(insights.bestWeekday, language) }),
    )

  for (const metric of ['minutesOnline', 'tasksCompleted', 'logtimeMinutes'] as const) {
    const change = insights.changes[metric]
    if (change === null) continue
    const name = t(`analytics.insights.metrics.${metric}`)
    if (change === 0) sentences.push(t('analytics.insights.same', { metric: name }))
    else
      sentences.push(
        t(change > 0 ? 'analytics.insights.up' : 'analytics.insights.down', {
          metric: name,
          value: Math.abs(change),
        }),
      )
  }

  if (report.correctionPoints.length > 0)
    sentences.push(
      t('analytics.insights.correctionPoints', {
        earned: totals.correctionPointsEarned,
        spent: totals.correctionPointsSpent,
      }),
    )

  return sentences
}
