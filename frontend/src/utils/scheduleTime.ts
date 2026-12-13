import { addDays, dayOf, today, type Day } from './week'

// Times of the shared schedule. A timed event is a moment: it shows on the
// user's own dates and hours. An all-day event covers whole calendar days,
// saved from midnight UTC to midnight UTC, like the Weekly view's days: it
// falls on the same dates for everyone.

function pad(value: number) {
  return String(value).padStart(2, '0')
}

// The user's own date of a moment
export function localDay(iso: string): Day {
  return today(new Date(iso))
}

// The user's own time of a moment, as "HH:MM"
export function localTime(iso: string) {
  const date = new Date(iso)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// The moment of `time` ("HH:MM") on `day`, in the user's time zone
export function localInstant(day: Day, time: string) {
  const [year, month, date] = day.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(year, month - 1, date, hours, minutes).toISOString()
}

export function allDayRange(day: Day) {
  return { startsAt: `${day}T00:00:00.000Z`, endsAt: `${addDays(day, 1)}T00:00:00.000Z` }
}

// The period to fetch for the week of `monday`, in the user's time zone
export function weekRange(monday: Day) {
  return { from: localInstant(monday, '00:00'), to: localInstant(addDays(monday, 7), '00:00') }
}

// The days of `days` the event covers
export function eventDays(
  event: { startsAt: string; endsAt: string; allDay: boolean },
  days: readonly Day[],
) {
  const first = event.allDay ? dayOf(event.startsAt) : localDay(event.startsAt)
  // The end is excluded: an event until midnight does not cover the next day
  const lastMoment = new Date(new Date(event.endsAt).getTime() - 1).toISOString()
  const last = event.allDay ? dayOf(lastMoment) : localDay(lastMoment)
  if (!first || !last) return []
  return days.filter((day) => day >= first && day <= last)
}

// A timed event on one day: the end must come after the start
export function timedRange(day: Day, start: string, end: string) {
  const startsAt = localInstant(day, start)
  const endsAt = localInstant(day, end)
  return new Date(endsAt).getTime() > new Date(startsAt).getTime() ? { startsAt, endsAt } : null
}
