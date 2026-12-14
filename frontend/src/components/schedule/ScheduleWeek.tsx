import { Lock, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ScheduleEvent } from '../../services/scheduleApi'
import { eventDays, localTime } from '../../utils/scheduleTime'
import { addDays, formatDay, startOfWeek, today, weekDays, type Day } from '../../utils/week'

type ScheduleWeekProps = {
  monday: Day
  onMonday: (monday: Day) => void
  events: ScheduleEvent[]
  canAdd: boolean
  onAdd: (day: Day) => void
  onOpen: (event: Extract<ScheduleEvent, { busy: false }>) => void
}

// All-day events first, then by start
function byStart(a: ScheduleEvent, b: ScheduleEvent) {
  return Number(b.allDay) - Number(a.allDay) || a.startsAt.localeCompare(b.startsAt)
}

// The events of a shared schedule, one column per day from Monday to Sunday
function ScheduleWeek({ monday, onMonday, events, canAdd, onAdd, onOpen }: ScheduleWeekProps) {
  const { t, i18n } = useTranslation()
  const days = weekDays(monday)
  const currentDay = today()

  const when = (event: ScheduleEvent) =>
    event.allDay
      ? t('schedulePage.allDay')
      : `${localTime(event.startsAt)}–${localTime(event.endsAt)}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onMonday(addDays(monday, -7))}
          aria-label={t('plannerPage.weekly.previous')}
        >
          ‹
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onMonday(startOfWeek(currentDay))}
        >
          {t('plannerPage.weekly.thisWeek')}
        </button>
        <span className="font-semibold">
          {formatDay(days[0], i18n.language, { day: 'numeric', month: 'short' })}
          {' – '}
          {formatDay(days[6], i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onMonday(addDays(monday, 7))}
          aria-label={t('plannerPage.weekly.next')}
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((day) => (
          <section
            key={day}
            className="flex min-h-[120px] min-w-0 flex-col gap-2 rounded-xl bg-base-200 p-2 xl:min-h-[320px]"
          >
            <div className="flex items-center justify-between gap-1">
              <h3 className={`text-sm font-bold ${day === currentDay ? 'text-green-500' : ''}`}>
                <span className="capitalize">
                  {formatDay(day, i18n.language, { weekday: 'short' })}
                </span>{' '}
                {formatDay(day, i18n.language, { day: 'numeric' })}
              </h3>
              {canAdd && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => onAdd(day)}
                  aria-label={t('schedulePage.addEventOn', {
                    day: formatDay(day, i18n.language, {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    }),
                  })}
                >
                  <Plus aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>

            {events
              .filter((event) => eventDays(event, [day]).length > 0)
              .sort(byStart)
              .map((event) =>
                event.busy ? (
                  <div
                    key={event.id}
                    className="rounded-lg bg-base-300 p-2 text-xs text-base-content/60"
                  >
                    <p className="font-semibold">{t('schedulePage.busy')}</p>
                    <p>{when(event)}</p>
                  </div>
                ) : (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onOpen(event)}
                    className="rounded-lg bg-base-100 p-2 text-left text-xs shadow hover:ring-2 hover:ring-green-500"
                  >
                    <p className="flex items-center gap-1 font-semibold">
                      {event.visibility === 'PRIVATE' && (
                        <Lock
                          aria-label={t('schedulePage.visibility.PRIVATE')}
                          className="size-3 shrink-0"
                        />
                      )}
                      <span className="min-w-0 wrap-anywhere">{event.title}</span>
                    </p>
                    <p className="text-base-content/70">{when(event)}</p>
                  </button>
                ),
              )}
          </section>
        ))}
      </div>
    </div>
  )
}

export default ScheduleWeek
