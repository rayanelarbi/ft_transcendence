import { describe, expect, it } from 'vitest'
import type { AnalyticsDay } from '../../services/analyticsApi'
import {
  addDays,
  daysBetween,
  formatDuration,
  parisToday,
  parseDay,
  timeBuckets,
  weekStart,
} from './format'

const day = (
  date: string,
  minutesOnline: number | null,
  logtimeMinutes: number | null,
): AnalyticsDay => ({
  day: date,
  minutesOnline,
  logins: 0,
  tasksCompleted: 0,
  friendsAdded: 0,
  messagesSent: 0,
  logtimeMinutes,
})

describe('dates', () => {
  it('gives today in Paris, whatever the browser time zone', () => {
    // 23:30 UTC in winter is already the next day in Paris
    expect(parisToday(new Date('2026-12-03T23:30:00Z'))).toBe('2026-12-04')
    expect(parisToday(new Date('2026-12-03T22:59:59Z'))).toBe('2026-12-03')
    // Tokyo is ahead: at 02:00 there on the 10th, it is still the 9th in Paris
    expect(parisToday(new Date('2026-12-09T17:00:00Z'))).toBe('2026-12-09')
    // summer time
    expect(parisToday(new Date('2026-07-14T22:30:00Z'))).toBe('2026-07-15')
  })

  it('counts the days between two days', () => {
    expect(daysBetween('2026-12-09', '2026-12-10')).toBe(1)
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-12-10', '2026-12-09')).toBe(-1)
  })

  it('reads a day as local midnight', () => {
    const date = parseDay('2026-12-04')
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 11, 4, 0,
    ])
  })

  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('finds the Monday of a week', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30')
    expect(weekStart('2026-11-30')).toBe('2026-11-30')
  })
})

describe('formatDuration', () => {
  it('writes minutes, then hours and minutes', () => {
    expect(formatDuration(0)).toBe('0 min')
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(125)).toBe('2 h 05')
  })
})

describe('timeBuckets', () => {
  it('keeps one bar per day up to a month', () => {
    const { weekly, buckets } = timeBuckets([day('2026-12-01', 30, 60), day('2026-12-02', 0, null)])
    expect(weekly).toBe(false)
    expect(buckets).toEqual([
      { start: '2026-12-01', minutesOnline: 30, logtimeMinutes: 60 },
      { start: '2026-12-02', minutesOnline: 0, logtimeMinutes: null },
    ])
  })

  it('groups by week after a month, and keeps a filtered source empty', () => {
    const days = Array.from({ length: 35 }, (_, index) =>
      day(addDays('2026-11-02', index), 10, null),
    )
    const { weekly, buckets } = timeBuckets(days)
    expect(weekly).toBe(true)
    expect(buckets).toHaveLength(5)
    expect(buckets[0]).toEqual({ start: '2026-11-02', minutesOnline: 70, logtimeMinutes: null })
  })
})
