import { describe, expect, it } from 'vitest'
import { addDays, dayOf, dueDateFor, startOfWeek, today, weekDays } from './week'

describe('startOfWeek', () => {
  it('goes back to Monday', () => {
    expect(startOfWeek('2026-12-04')).toBe('2026-11-30') // a Friday
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30') // Sunday ends the week
  })

  it('keeps a Monday', () => {
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30')
  })

  it('crosses a year', () => {
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28')
  })
})

describe('weekDays', () => {
  it('lists Monday to Sunday', () => {
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })
})

describe('addDays', () => {
  it('moves by whole days, across months and daylight saving changes', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31')
  })
})

describe('today', () => {
  it('reads the user own date, not the UTC one', () => {
    expect(today(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04')
  })
})

describe('dueDateFor and dayOf', () => {
  it('saves a day at noon UTC and reads it back', () => {
    expect(dueDateFor('2026-12-04')).toBe('2026-12-04T12:00:00.000Z')
    expect(dayOf(dueDateFor('2026-12-04'))).toBe('2026-12-04')
  })

  it('reads the UTC date of any saved time', () => {
    expect(dayOf('2026-12-04T23:00:00Z')).toBe('2026-12-04')
  })

  it('has no day for no due date or an unreadable one', () => {
    expect(dayOf(null)).toBeNull()
    expect(dayOf(undefined)).toBeNull()
    expect(dayOf('soon')).toBeNull()
  })
})
