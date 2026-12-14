import { describe, expect, it } from 'vitest'
import {
  allDayRange,
  eventDays,
  localDay,
  localInstant,
  localTime,
  timedRange,
  weekRange,
} from './scheduleTime'
import { weekDays } from './week'

// Written to pass in any time zone: timed events are built with localInstant
const week = weekDays('2026-12-07')

describe('localInstant', () => {
  it('reads back as the same local day and time', () => {
    const instant = localInstant('2026-12-09', '14:30')
    expect(localDay(instant)).toBe('2026-12-09')
    expect(localTime(instant)).toBe('14:30')
  })
})

describe('timedRange', () => {
  it('needs an end after the start', () => {
    expect(timedRange('2026-12-09', '09:00', '10:00')).toEqual({
      startsAt: localInstant('2026-12-09', '09:00'),
      endsAt: localInstant('2026-12-09', '10:00'),
    })
    expect(timedRange('2026-12-09', '10:00', '10:00')).toBeNull()
    expect(timedRange('2026-12-09', '11:00', '10:00')).toBeNull()
  })
})

describe('allDayRange', () => {
  it('covers the calendar day, midnight to midnight UTC', () => {
    expect(allDayRange('2026-12-31')).toEqual({
      startsAt: '2026-12-31T00:00:00.000Z',
      endsAt: '2027-01-01T00:00:00.000Z',
    })
  })
})

describe('weekRange', () => {
  it('goes from Monday to the next Monday, at local midnight', () => {
    expect(weekRange('2026-12-07')).toEqual({
      from: localInstant('2026-12-07', '00:00'),
      to: localInstant('2026-12-14', '00:00'),
    })
  })
})

describe('eventDays', () => {
  it('puts a timed event on its local day', () => {
    const event = { ...timedRange('2026-12-09', '09:00', '10:00')!, allDay: false }
    expect(eventDays(event, week)).toEqual(['2026-12-09'])
  })

  it('does not put an event ending at midnight on the next day', () => {
    const event = {
      startsAt: localInstant('2026-12-09', '22:00'),
      endsAt: localInstant('2026-12-10', '00:00'),
      allDay: false,
    }
    expect(eventDays(event, week)).toEqual(['2026-12-09'])
  })

  it('puts an event over several days on each of them', () => {
    const event = {
      startsAt: localInstant('2026-12-12', '20:00'),
      endsAt: localInstant('2026-12-15', '08:00'),
      allDay: false,
    }
    expect(eventDays(event, week)).toEqual(['2026-12-12', '2026-12-13'])
  })

  it('puts an all-day event on its calendar day, whatever the time zone', () => {
    expect(eventDays({ ...allDayRange('2026-12-07'), allDay: true }, week)).toEqual(['2026-12-07'])
    expect(eventDays({ ...allDayRange('2026-12-13'), allDay: true }, week)).toEqual(['2026-12-13'])
    expect(eventDays({ ...allDayRange('2026-12-14'), allDay: true }, week)).toEqual([])
  })
})
