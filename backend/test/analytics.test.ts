import { describe, expect, it } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import { isNewMinute, today } from '../src/service/analytics.ts'

const at = (iso: string) => Temporal.Instant.from(iso)

describe('today', () => {
  it('uses the Paris date, not the UTC one', () => {
    // 23:30 UTC in winter is already 00:30 the next day in Paris
    expect(today(at('2026-12-03T23:30:00Z'))).toBe('2026-12-04')
    expect(today(at('2026-12-03T22:59:59Z'))).toBe('2026-12-03')
  })

  it('follows summer time', () => {
    expect(today(at('2026-07-14T22:30:00Z'))).toBe('2026-07-15')
    expect(today(at('2026-07-14T21:59:59Z'))).toBe('2026-07-14')
  })
})

describe('isNewMinute', () => {
  const t = (seconds: number) => seconds * 1000

  it('counts the first heartbeat of a user', () => {
    expect(isNewMinute(new Map(), 1, t(0))).toBe(true)
  })

  it('counts a heartbeat 60 s after the previous one, and at exactly 50 s', () => {
    const counted = new Map<number, number>()
    expect(isNewMinute(counted, 1, t(0))).toBe(true)
    expect(isNewMinute(counted, 1, t(60))).toBe(true)
    expect(isNewMinute(counted, 1, t(110))).toBe(true)
  })

  it('ignores the heartbeat of a second tab sent a few seconds later', () => {
    const counted = new Map<number, number>()
    expect(isNewMinute(counted, 1, t(0))).toBe(true)
    expect(isNewMinute(counted, 1, t(5))).toBe(false)
  })

  it('keeps counting one minute per minute with 2 tabs 30 s apart', () => {
    const counted = new Map<number, number>()
    // tab A at 0, 60, 120…, tab B at 30, 90, 150…
    const beats = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270]
    const results = beats.map((s) => isNewMinute(counted, 1, t(s)))
    expect(results).toEqual([true, false, true, false, true, false, true, false, true, false])
  })

  it('counts each user on their own', () => {
    const counted = new Map<number, number>()
    expect(isNewMinute(counted, 1, t(0))).toBe(true)
    expect(isNewMinute(counted, 2, t(10))).toBe(true)
    expect(isNewMinute(counted, 1, t(20))).toBe(false)
  })
})
