import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveTaskDueDate } from '../../services/plannerMoves'
import { addDays, dayOf, dueDateFor, startOfWeek, today, weekDays, type Day } from '../../utils/week'

export type WeeklyTask = {
  id: number
  title: string
  status: boolean
  dueDate?: string | null
}

type WeeklyViewProps = {
  tasks: WeeklyTask[]
  onToggle: (taskId: number) => void
  onDelete: (taskId: number) => void
  // Shows the task on its new day right away (and back, if saving failed)
  onDated: (taskId: number, dueDate: string | null) => void
  // Another user moved the task first: fetch the list again
  onConflict: () => void
}

const UNSCHEDULED = 'unscheduled'
type DropZone = Day | typeof UNSCHEDULED

// Read in UTC: a Day is a calendar date, not a moment
function formatDay(day: Day, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(dueDateFor(day)))
}

// The tasks of a Weekly list, one column per day from Monday to Sunday, and
// the tasks with no day below. Dragging a task to a day plans it on that day.
function WeeklyView({ tasks, onToggle, onDelete, onDated, onConflict }: WeeklyViewProps) {
  const { t, i18n } = useTranslation()
  const [monday, setMonday] = useState(() => startOfWeek(today()))
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [hovered, setHovered] = useState<DropZone | null>(null)

  const days = weekDays(monday)
  const currentDay = today()
  const tasksOf = (zone: DropZone) => tasks
    .filter((task) => (dayOf(task.dueDate) ?? UNSCHEDULED) === zone)
    .sort((a, b) => Number(a.status) - Number(b.status) || a.id - b.id)

  async function drop(zone: DropZone) {
    const task = tasks.find((item) => item.id === draggedId)
    setDraggedId(null)
    setHovered(null)
    if (!task || (dayOf(task.dueDate) ?? UNSCHEDULED) === zone) return

    const previous = task.dueDate ?? null
    const dueDate = zone === UNSCHEDULED ? null : dueDateFor(zone)
    onDated(task.id, dueDate)

    const saved = await saveTaskDueDate(task.id, dueDate, previous)
    if (saved === 'conflict') onConflict()
    else if (saved === 'failed') onDated(task.id, previous)
  }

  const dropZoneProps = (zone: DropZone) => ({
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault()
      setHovered(zone)
    },
    onDragLeave: () => setHovered(null),
    onDrop: (event: React.DragEvent) => {
      event.preventDefault()
      void drop(zone)
    },
  })

  const zoneClass = (zone: DropZone) => (hovered === zone
    ? 'bg-green-500/20 border-2 border-green-500'
    : 'bg-base-200 border-2 border-transparent')

  const renderTask = (task: WeeklyTask) => (
    <div
      key={task.id}
      draggable
      onDragStart={() => setDraggedId(task.id)}
      onDragEnd={() => { setDraggedId(null); setHovered(null) }}
      className={`flex items-center gap-2 bg-base-100 p-2 rounded-lg shadow cursor-grab ${draggedId === task.id ? 'opacity-40' : ''}`}
    >
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-pressed={task.status}
        aria-label={t('plannerPage.weekly.toggle', { title: task.title })}
        className={`shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center ${task.status ? 'bg-green-500 border-green-500 text-white' : 'bg-white border-gray-400 hover:border-green-500'}`}
      >
        {task.status && <span className="text-xs font-bold">✓</span>}
      </button>
      <span className={`flex-1 min-w-0 break-words text-sm ${task.status ? 'line-through text-gray-400' : ''}`}>
        {task.title}
      </span>
      <button
        type="button"
        onClick={() => onDelete(task.id)}
        aria-label={t('plannerPage.weekly.delete', { title: task.title })}
        className="shrink-0 text-red-500"
      >
        🗑️
      </button>
    </div>
  )

  const unscheduled = tasksOf(UNSCHEDULED)

  return (
    <div className="flex flex-col gap-4 w-[95%] mx-auto">
      <div className="flex items-center justify-center gap-3">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonday(addDays(monday, -7))}
          aria-label={t('plannerPage.weekly.previous')}>
          ‹
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonday(startOfWeek(currentDay))}>
          {t('plannerPage.weekly.thisWeek')}
        </button>
        <span className="font-semibold">
          {formatDay(days[0], i18n.language, { day: 'numeric', month: 'short' })}
          {' – '}
          {formatDay(days[6], i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonday(addDays(monday, 7))}
          aria-label={t('plannerPage.weekly.next')}>
          ›
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
        {days.map((day) => (
          <section key={day} {...dropZoneProps(day)}
            className={`rounded-xl p-2 min-h-[160px] md:min-h-[320px] flex flex-col gap-2 transition-colors ${zoneClass(day)}`}>
            <h3 className={`text-center text-sm font-bold ${day === currentDay ? 'text-green-500' : ''}`}>
              <span className="capitalize">{formatDay(day, i18n.language, { weekday: 'short' })}</span>
              {' '}
              {formatDay(day, i18n.language, { day: 'numeric' })}
            </h3>
            {tasksOf(day).map(renderTask)}
          </section>
        ))}
      </div>

      <section {...dropZoneProps(UNSCHEDULED)}
        className={`rounded-xl p-3 flex flex-col gap-2 transition-colors ${zoneClass(UNSCHEDULED)}`}>
        <h3 className="text-sm font-bold">{t('plannerPage.weekly.unscheduled')}</h3>
        {unscheduled.length === 0
          ? <p className="text-sm text-gray-500">{t('plannerPage.weekly.unscheduledEmpty')}</p>
          : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">{unscheduled.map(renderTask)}</div>}
      </section>
    </div>
  )
}

export default WeeklyView
