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
  const now = at('2026-12-04T12:00:00Z')

  it('counts the first heartbeat of a user never seen', () => {
    expect(isNewMinute(null, now)).toBe(true)
  })

  it('counts a heartbeat 60 s after the previous one', () => {
    expect(isNewMinute(at('2026-12-04T11:59:00Z'), now)).toBe(true)
  })

  it('counts a heartbeat at exactly 50 s', () => {
    expect(isNewMinute(at('2026-12-04T11:59:10Z'), now)).toBe(true)
  })

  it('ignores the heartbeat of a second tab sent a few seconds later', () => {
    expect(isNewMinute(at('2026-12-04T11:59:55Z'), now)).toBe(false)
  })
})
