// Days of the Weekly view, as calendar dates 'YYYY-MM-DD'.
//
// A task planned on a day is saved at noon UTC of that date: whatever the
// user's time zone (from UTC-11 to UTC+11), it then falls on the same date for
// everyone, and the date reads back from its UTC part.

export type Day = string

const DAY_MS = 24 * 60 * 60 * 1000

function fromUtc(date: Date): Day {
  return date.toISOString().slice(0, 10)
}

function toUtc(day: Day) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date))
}

// The user's own date today
export function today(now = new Date()): Day {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const date = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${date}`
}

export function addDays(day: Day, count: number): Day {
  return fromUtc(new Date(toUtc(day).getTime() + count * DAY_MS))
}

// The Monday of the week of `day`
export function startOfWeek(day: Day): Day {
  const weekday = (toUtc(day).getUTCDay() + 6) % 7 // Monday 0 ... Sunday 6
  return addDays(day, -weekday)
}

// The seven days from Monday
export function weekDays(monday: Day): Day[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

// What the backend saves for a task planned on `day`
export function dueDateFor(day: Day): string {
  return `${day}T12:00:00.000Z`
}

// The day a saved due date falls on; null for none or an unreadable value
export function dayOf(dueDate: string | null | undefined): Day | null {
  if (!dueDate) return null
  const date = new Date(dueDate)
  return Number.isNaN(date.getTime()) ? null : fromUtc(date)
}

// A day for people to read, such as "Mon 7". Read in UTC: a Day is a calendar
// date, not a moment.
export function formatDay(day: Day, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(dueDateFor(day)),
  )
}
