import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, formatDay } from './format'

const PRESETS = [7, 30, 90] as const
// the backend refuses more than that
const MAX_DAYS = 366

type Range = { from: string; to: string }

type Props = {
  range: Range
  today: string
  onChange: (range: Range) => void
}

// 7 / 30 / 90 days buttons + 2 date inputs.
// The inputs are in the browser language, so we also write the dates in the app language next to them.
function DateRangeFilter({ range, today, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const longDate = { day: 'numeric', month: 'short', year: 'numeric' } as const

  // what is in the 2 inputs. Typing a year goes through 0002, 0020, 0202...
  // so a typed date is only used once its year looks real
  const [typed, setTyped] = useState(range)
  const isRealDay = (day: string) => day >= '2000-01-01'

  const apply = (next: Range) => {
    setTyped(next)
    onChange(next)
  }

  // the keyboard can go past min/max: no future date, and if the range is
  // reversed or too long, the other date follows
  const setFrom = (value: string) => {
    setTyped({ ...typed, from: value })
    if (!isRealDay(value)) return
    const from = value > today ? today : value
    const lastTo = addDays(from, MAX_DAYS - 1)
    let to = range.to
    if (to < from) to = from
    if (to > lastTo) to = lastTo < today ? lastTo : today
    apply({ from, to })
  }
  const setTo = (value: string) => {
    setTyped({ ...typed, to: value })
    if (!isRealDay(value)) return
    const to = value > today ? today : value
    const firstFrom = addDays(to, -(MAX_DAYS - 1))
    let from = range.from
    if (from > to) from = to
    if (from < firstFrom) from = firstFrom
    apply({ from, to })
  }

  return (
    <div
      className="flex min-w-0 max-w-full flex-wrap items-center gap-2"
      role="group"
      aria-label={t('analytics.filters.period')}
    >
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((days) => {
          const from = addDays(today, -(days - 1))
          const active = range.from === from && range.to === today
          return (
            <button
              key={days}
              type="button"
              aria-pressed={active}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost border-base-content/15'}`}
              onClick={() => apply({ from, to: today })}
            >
              {t('analytics.filters.lastDays', { count: days })}
            </button>
          )
        })}
      </div>

      <label className="sr-only" htmlFor="analytics-from">
        {t('analytics.filters.from')}
      </label>
      <input
        id="analytics-from"
        type="date"
        className="input input-sm w-40 max-w-full"
        value={typed.from}
        max={range.to}
        onChange={(event) => setFrom(event.target.value)}
        onBlur={() => setTyped(range)}
      />
      <span className="text-sm text-base-content/55" aria-hidden="true">
        →
      </span>
      <label className="sr-only" htmlFor="analytics-to">
        {t('analytics.filters.to')}
      </label>
      <input
        id="analytics-to"
        type="date"
        className="input input-sm w-40 max-w-full"
        value={typed.to}
        min={range.from}
        max={today}
        onChange={(event) => setTo(event.target.value)}
        onBlur={() => setTyped(range)}
      />

      <span className="text-sm text-base-content/55">
        {t('analytics.filters.range', {
          from: formatDay(range.from, i18n.language, longDate),
          to: formatDay(range.to, i18n.language, longDate),
        })}
      </span>
    </div>
  )
}

export default DateRangeFilter
