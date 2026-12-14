import type { FastifyInstance } from 'fastify'
import { and, or } from '@prisma/orm-postgres/orm-client'
import { Temporal } from 'temporal-polyfill'
import { TIME_ZONE, today } from './analytics.ts'
import type { AnalyticsDay, AnalyticsQuery, AnalyticsReport, Source } from '../schema/analytics.ts'

export const MAX_DAYS = 366

export type Range = { from: string; to: string; sources: Source[] }

// default: last 30 days, both sources
export function parseRange(query: AnalyticsQuery, now: string): Range | { error: string } {
  let from, to
  try {
    to = Temporal.PlainDate.from(query.to ?? now)
    from = query.from ? Temporal.PlainDate.from(query.from) : to.subtract({ days: 29 })
  } catch {
    return { error: 'Invalid date' }
  }

  if (Temporal.PlainDate.compare(to, Temporal.PlainDate.from(now)) > 0)
    return { error: 'The end date is in the future' }
  if (Temporal.PlainDate.compare(from, to) > 0)
    return { error: 'The start date is after the end date' }
  if (from.until(to).days + 1 > MAX_DAYS) return { error: `${MAX_DAYS} days max` }

  const asked = (query.sources ?? 'app,intra').split(',')
  const sources = (['app', 'intra'] as const).filter((source) => asked.includes(source))

  return { from: from.toString(), to: to.toString(), sources }
}

// same number of days, just before
export function previousRange(from: string, to: string) {
  const start = Temporal.PlainDate.from(from)
  const length = start.until(Temporal.PlainDate.from(to)).days + 1
  return {
    from: start.subtract({ days: length }).toString(),
    to: start.subtract({ days: 1 }).toString(),
  }
}

export function daysBetween(from: string, to: string) {
  const days = []
  let day = Temporal.PlainDate.from(from)
  while (day.toString() <= to) {
    days.push(day.toString())
    day = day.add({ days: 1 })
  }
  return days
}

export type Rows = {
  activity: { day: string; minutesOnline: number; logins: number; tasksCompleted: number }[]
  friendDays: string[]
  messageDays: string[]
  logtime: { day: string; seconds: number }[]
  correctionPoints: { createdAt: Temporal.Instant; sum: number; total: number; reason: string }[]
}

function countByDay(days: string[]) {
  const counts = new Map<string, number>()
  for (const day of days) counts.set(day, (counts.get(day) ?? 0) + 1)
  return counts
}

function percent(now: number, before: number) {
  if (before === 0) return null
  return Math.round(((now - before) / before) * 100)
}

// No database in here so it can be tested easily
export function buildReport(range: Range, rows: Rows): AnalyticsReport {
  const app = range.sources.includes('app')
  const intra = range.sources.includes('intra')

  const activity = new Map(rows.activity.map((row) => [row.day, row]))
  const logtime = new Map(rows.logtime.map((row) => [row.day, row.seconds]))
  const friends = countByDay(rows.friendDays)
  const messages = countByDay(rows.messageDays)

  const getDay = (day: string): AnalyticsDay => ({
    day,
    minutesOnline: app ? (activity.get(day)?.minutesOnline ?? 0) : null,
    logins: app ? (activity.get(day)?.logins ?? 0) : null,
    tasksCompleted: app ? (activity.get(day)?.tasksCompleted ?? 0) : null,
    friendsAdded: app ? (friends.get(day) ?? 0) : null,
    messagesSent: app ? (messages.get(day) ?? 0) : null,
    logtimeMinutes: intra ? Math.round((logtime.get(day) ?? 0) / 60) : null,
  })

  const total = (list: AnalyticsDay[], key: keyof Omit<AnalyticsDay, 'day'>) =>
    list.reduce((sum, day) => sum + (day[key] ?? 0), 0)

  // active = anything at all that day
  const isActive = (day: AnalyticsDay) =>
    (day.minutesOnline ?? 0) +
      (day.logins ?? 0) +
      (day.tasksCompleted ?? 0) +
      (day.friendsAdded ?? 0) +
      (day.messagesSent ?? 0) +
      (day.logtimeMinutes ?? 0) >
    0

  const days = daysBetween(range.from, range.to).map(getDay)
  const previous = previousRange(range.from, range.to)
  const previousDays = daysBetween(previous.from, previous.to).map(getDay)

  const correctionPoints = !intra
    ? []
    : rows.correctionPoints
        .filter(
          (point) => today(point.createdAt) >= range.from && today(point.createdAt) <= range.to,
        )
        .sort((a, b) => Temporal.Instant.compare(a.createdAt, b.createdAt))
        .map((point) => ({
          at: point.createdAt.toString(),
          sum: point.sum,
          total: point.total,
          reason: point.reason,
        }))

  let streak = 0
  let longestStreak = 0
  for (const day of days) {
    streak = isActive(day) ? streak + 1 : 0
    longestStreak = Math.max(longestStreak, streak)
  }

  // weekday with the most time (peerly + cluster)
  const minutesPerWeekday = [0, 0, 0, 0, 0, 0, 0, 0]
  for (const day of days)
    minutesPerWeekday[Temporal.PlainDate.from(day.day).dayOfWeek]! +=
      (day.minutesOnline ?? 0) + (day.logtimeMinutes ?? 0)
  const best = Math.max(...minutesPerWeekday)

  const activeDays = days.filter(isActive).length
  const totals = {
    minutesOnline: total(days, 'minutesOnline'),
    logins: total(days, 'logins'),
    tasksCompleted: total(days, 'tasksCompleted'),
    friendsAdded: total(days, 'friendsAdded'),
    messagesSent: total(days, 'messagesSent'),
    logtimeMinutes: total(days, 'logtimeMinutes'),
    activeDays,
    correctionPointsEarned: correctionPoints
      .filter((p) => p.sum > 0)
      .reduce((sum, p) => sum + p.sum, 0),
    correctionPointsSpent: correctionPoints
      .filter((p) => p.sum < 0)
      .reduce((sum, p) => sum - p.sum, 0),
  }

  return {
    from: range.from,
    to: range.to,
    sources: range.sources,
    days,
    correctionPoints,
    totals,
    breakdown: !app
      ? []
      : [
          { key: 'logins', value: totals.logins },
          { key: 'tasksCompleted', value: totals.tasksCompleted },
          { key: 'friendsAdded', value: totals.friendsAdded },
          { key: 'messagesSent', value: totals.messagesSent },
        ],
    insights: {
      longestStreak,
      activeDaysRatio: Math.round((activeDays / days.length) * 100),
      bestWeekday: best > 0 ? minutesPerWeekday.indexOf(best) : null,
      changes: {
        minutesOnline: app
          ? percent(totals.minutesOnline, total(previousDays, 'minutesOnline'))
          : null,
        tasksCompleted: app
          ? percent(totals.tasksCompleted, total(previousDays, 'tasksCompleted'))
          : null,
        logtimeMinutes: intra
          ? percent(totals.logtimeMinutes, total(previousDays, 'logtimeMinutes'))
          : null,
      },
    },
  }
}

// start of a day in Paris
const startOf = (day: string) =>
  Temporal.PlainDate.from(day).toZonedDateTime({ timeZone: TIME_ZONE }).toInstant()

// gets the rows of the period + the previous one (for the % changes)
export async function getReport(app: FastifyInstance, userId: number, range: Range) {
  const from = previousRange(range.from, range.to).from
  const start = startOf(from)
  const end = startOf(Temporal.PlainDate.from(range.to).add({ days: 1 }).toString())
  const wantsApp = range.sources.includes('app')
  const wantsIntra = range.sources.includes('intra')
  const db = app.prisma.orm.public

  const [activity, friendships, messages, logtime, correctionPoints] = await Promise.all([
    wantsApp
      ? db.UserDailyActivity.where((row) =>
          and(row.userId.eq(userId), row.day.gte(from), row.day.lte(range.to)),
        )
          .select('day', 'minutesOnline', 'logins', 'tasksCompleted')
          .all()
      : [],
    wantsApp
      ? db.Friendship.where((row) =>
          and(
            or(row.requesterId.eq(userId), row.addresseeId.eq(userId)),
            row.status.eq('ACCEPTED'),
            row.updatedAt.gte(start),
            row.updatedAt.lt(end),
          ),
        )
          .select('updatedAt')
          .all()
      : [],
    wantsApp
      ? db.Message.where((row) =>
          and(row.senderId.eq(userId), row.createdAt.gte(start), row.createdAt.lt(end)),
        )
          .select('createdAt')
          .all()
      : [],
    wantsIntra
      ? db.IntraLogtime.where((row) =>
          and(row.userId.eq(userId), row.day.gte(from), row.day.lte(range.to)),
        )
          .select('day', 'seconds')
          .all()
      : [],
    wantsIntra
      ? db.IntraCorrectionPoint.where((row) =>
          and(row.userId.eq(userId), row.createdAt.gte(start), row.createdAt.lt(end)),
        )
          .select('createdAt', 'sum', 'total', 'reason')
          .all()
      : [],
  ])

  return buildReport(range, {
    activity,
    // accepting a request updates the friendship, so updatedAt = day it was accepted
    friendDays: friendships.map((row) => today(row.updatedAt)),
    messageDays: messages.map((row) => today(row.createdAt)),
    logtime,
    correctionPoints,
  })
}

const CSV_TITLES = {
  en: {
    days: [
      'Day',
      'Minutes online',
      'Logins',
      'Tasks completed',
      'Friends added',
      'Messages sent',
      '42 logtime (minutes)',
    ],
    points: ['Date', 'Correction points', 'Balance', 'Reason'],
  },
  fr: {
    days: [
      'Jour',
      'Minutes en ligne',
      'Connexions',
      'Tâches terminées',
      'Amis ajoutés',
      'Messages envoyés',
      'Temps de log 42 (minutes)',
    ],
    points: ['Date', 'Points de correction', 'Solde', 'Raison'],
  },
  es: {
    days: [
      'Día',
      'Minutos en línea',
      'Inicios de sesión',
      'Tareas completadas',
      'Amigos añadidos',
      'Mensajes enviados',
      'Tiempo de log 42 (minutos)',
    ],
    points: ['Fecha', 'Puntos de corrección', 'Saldo', 'Motivo'],
  },
}

// ; because that's what excel expects in french
export function csvCell(value: string | number | null) {
  if (value === null) return ''
  const text = String(value)
  return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const csvLine = (cells: (string | number | null)[]) => cells.map(csvCell).join(';')

export function toCsv(report: AnalyticsReport, lang: 'en' | 'fr' | 'es' = 'en') {
  const titles = CSV_TITLES[lang]
  const lines = [csvLine(titles.days)]
  for (const d of report.days)
    lines.push(
      csvLine([
        d.day,
        d.minutesOnline,
        d.logins,
        d.tasksCompleted,
        d.friendsAdded,
        d.messagesSent,
        d.logtimeMinutes,
      ]),
    )

  if (report.correctionPoints.length) {
    lines.push('', csvLine(titles.points))
    for (const point of report.correctionPoints) {
      const at = Temporal.Instant.from(point.at).toZonedDateTimeISO(TIME_ZONE)
      const date = `${at.toPlainDate()} ${at.toPlainTime().toString({ smallestUnit: 'minute' })}`
      lines.push(csvLine([date, point.sum, point.total, point.reason]))
    }
  }

  // the BOM is for excel, otherwise accents are broken
  return '﻿' + lines.join('\r\n') + '\r\n'
}
