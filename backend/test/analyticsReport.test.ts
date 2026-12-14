import { describe, expect, it } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import {
  buildReport,
  csvCell,
  daysBetween,
  parseRange,
  previousRange,
  toCsv,
  type Rows,
} from '../src/service/analyticsReport.ts'

const TODAY = '2026-12-04'

describe('parseRange', () => {
  it('defaults to the last 30 days and both sources', () => {
    expect(parseRange({}, TODAY)).toEqual({
      from: '2026-11-05',
      to: TODAY,
      sources: ['app', 'intra'],
    })
  })

  it('keeps only the requested source', () => {
    expect(parseRange({ sources: 'intra' }, TODAY)).toMatchObject({ sources: ['intra'] })
  })

  it('rejects impossible or reversed dates', () => {
    expect(parseRange({ from: '2026-02-30' }, TODAY)).toEqual({ error: 'Invalid date' })
    expect(parseRange({ from: '2026-12-03', to: '2026-12-01' }, TODAY)).toHaveProperty('error')
  })

  it('rejects a period that ends in the future', () => {
    expect(parseRange({ to: '2026-12-05' }, TODAY)).toHaveProperty('error')
  })

  it('accepts 366 days but not 367', () => {
    expect(parseRange({ from: '2025-12-04', to: TODAY }, TODAY)).not.toHaveProperty('error')
    expect(parseRange({ from: '2025-12-03', to: TODAY }, TODAY)).toHaveProperty('error')
  })
})

describe('periods', () => {
  it('lists every day, across months', () => {
    expect(daysBetween('2026-11-29', '2026-12-02')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ])
  })

  it('takes the previous period of the same length', () => {
    expect(previousRange('2026-12-01', '2026-12-07')).toEqual({
      from: '2026-11-24',
      to: '2026-11-30',
    })
  })
})

const emptyRows: Rows = {
  activity: [],
  friendDays: [],
  messageDays: [],
  logtime: [],
  correctionPoints: [],
}
const range = {
  from: '2026-11-30',
  to: '2026-12-06',
  sources: ['app', 'intra'] as Array<'app' | 'intra'>,
}

describe('buildReport', () => {
  const rows: Rows = {
    activity: [
      // Previous period (23 to 29 November)
      { day: '2026-11-24', minutesOnline: 50, logins: 1, tasksCompleted: 2 },
      // Selected period: Monday 30 November to Sunday 6 December
      { day: '2026-11-30', minutesOnline: 30, logins: 1, tasksCompleted: 1 },
      { day: '2026-12-01', minutesOnline: 20, logins: 2, tasksCompleted: 0 },
      { day: '2026-12-04', minutesOnline: 50, logins: 1, tasksCompleted: 3 },
    ],
    friendDays: ['2026-12-01', '2026-12-01'],
    messageDays: ['2026-12-01', '2026-12-04', '2026-12-04'],
    logtime: [
      { day: '2026-12-02', seconds: 3 * 3600 },
      { day: '2026-12-04', seconds: 5 * 3600 + 29 },
    ],
    correctionPoints: [
      {
        createdAt: Temporal.Instant.from('2026-12-03T09:00:00Z'),
        sum: 1,
        total: 5,
        reason: 'Earning after defense',
      },
      {
        createdAt: Temporal.Instant.from('2026-12-01T09:00:00Z'),
        sum: -1,
        total: 4,
        reason: 'Defense plannification',
      },
      // Outside the period
      {
        createdAt: Temporal.Instant.from('2026-11-20T09:00:00Z'),
        sum: -1,
        total: 5,
        reason: 'Defense plannification',
      },
    ],
  }
  const report = buildReport(range, rows)

  it('returns one row per day with zeros for empty days', () => {
    expect(report.days).toHaveLength(7)
    expect(report.days[1]).toEqual({
      day: '2026-12-01',
      minutesOnline: 20,
      logins: 2,
      tasksCompleted: 0,
      friendsAdded: 2,
      messagesSent: 1,
      logtimeMinutes: 0,
    })
    expect(report.days[5]).toEqual({
      day: '2026-12-05',
      minutesOnline: 0,
      logins: 0,
      tasksCompleted: 0,
      friendsAdded: 0,
      messagesSent: 0,
      logtimeMinutes: 0,
    })
  })

  it('adds up the period', () => {
    expect(report.totals).toEqual({
      minutesOnline: 100,
      logins: 4,
      tasksCompleted: 4,
      friendsAdded: 2,
      messagesSent: 3,
      logtimeMinutes: 480,
      activeDays: 4,
      correctionPointsEarned: 1,
      correctionPointsSpent: 1,
    })
  })

  it('splits the actions for the breakdown chart', () => {
    expect(report.breakdown).toEqual([
      { key: 'logins', value: 4 },
      { key: 'tasksCompleted', value: 4 },
      { key: 'friendsAdded', value: 2 },
      { key: 'messagesSent', value: 3 },
    ])
  })

  it('counts a day with only messages as active', () => {
    const messagesOnly = buildReport(range, { ...emptyRows, messageDays: ['2026-12-02'] })
    expect(messagesOnly.totals.activeDays).toBe(1)
  })

  it('keeps the correction points of the period, oldest first', () => {
    expect(report.correctionPoints.map((point) => point.at)).toEqual([
      '2026-12-01T09:00:00Z',
      '2026-12-03T09:00:00Z',
    ])
  })

  it('finds the streak, the best day and the changes', () => {
    // 30 Nov to 2 Dec active, 3 Dec only has a correction point, 4 Dec active again
    expect(report.insights.longestStreak).toBe(3)
    expect(report.insights.activeDaysRatio).toBe(57)
    // Friday 4 December: 50 min online + 5 h at the cluster
    expect(report.insights.bestWeekday).toBe(5)
    expect(report.insights.changes).toEqual({
      minutesOnline: 100,
      tasksCompleted: 100,
      logtimeMinutes: null,
    })
  })

  it('leaves out the filtered source', () => {
    const intraOnly = buildReport({ ...range, sources: ['intra'] }, rows)
    expect(intraOnly.days[0]).toMatchObject({
      minutesOnline: null,
      logins: null,
      logtimeMinutes: 0,
    })
    expect(intraOnly.totals.activeDays).toBe(2)
    expect(intraOnly.breakdown).toEqual([])
    expect(intraOnly.insights.changes.minutesOnline).toBeNull()

    const appOnly = buildReport({ ...range, sources: ['app'] }, rows)
    expect(appOnly.correctionPoints).toEqual([])
    expect(appOnly.days[2]?.logtimeMinutes).toBeNull()
  })

  it('has no best day and no streak without any activity', () => {
    const empty = buildReport(range, emptyRows)
    expect(empty.insights).toMatchObject({
      longestStreak: 0,
      activeDaysRatio: 0,
      bestWeekday: null,
    })
  })
})

describe('CSV', () => {
  it('quotes separators, quotes and line breaks', () => {
    expect(csvCell('plain')).toBe('plain')
    expect(csvCell('a;b')).toBe('"a;b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell(-3)).toBe('-3')
    expect(csvCell(null)).toBe('')
  })

  it('writes a UTF-8 BOM, translated headers and the correction points block', () => {
    const report = buildReport(
      { from: '2026-12-01', to: '2026-12-01', sources: ['app', 'intra'] },
      {
        ...emptyRows,
        activity: [{ day: '2026-12-01', minutesOnline: 12, logins: 1, tasksCompleted: 0 }],
        correctionPoints: [
          {
            createdAt: Temporal.Instant.from('2026-12-01T09:05:00Z'),
            sum: -1,
            total: 4,
            reason: 'Defense plannification',
          },
        ],
      },
    )
    const csv = toCsv(report, 'fr')

    expect(csv.startsWith('\uFEFFJour;Minutes en ligne;')).toBe(true)
    expect(csv.split('\r\n')).toEqual([
      '\uFEFFJour;Minutes en ligne;Connexions;Tâches terminées;Amis ajoutés;Messages envoyés;Temps de log 42 (minutes)',
      '2026-12-01;12;1;0;0;0;0',
      '',
      'Date;Points de correction;Solde;Raison',
      '2026-12-01 10:05;-1;4;Defense plannification',
      '',
    ])
  })

  it('leaves the cells of a filtered source empty', () => {
    const report = buildReport(
      { from: '2026-12-01', to: '2026-12-01', sources: ['intra'] },
      emptyRows,
    )
    expect(toCsv(report).split('\r\n')[1]).toBe('2026-12-01;;;;;;0')
  })
})
