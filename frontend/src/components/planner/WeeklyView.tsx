import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { saveTaskDueDate, saveTaskMoves } from '../../services/plannerMoves'
import type { PlannerTask } from '../../types/planner'
import {
  addDays,
  dayOf,
  dueDateFor,
  formatDay,
  startOfWeek,
  today,
  weekDays,
  type Day,
} from '../../utils/week'
import { byPosition, dropOnTask } from '../../utils/weeklyOrder'
import { isValidTitle, isValidTitleEdit, TITLE_MAX_LENGTH } from '../../utils/plannerTitle'

type WeeklyViewProps = {
  tasks: PlannerTask[]
  onToggle: (taskId: number) => void
  onDelete: (taskId: number) => void
  // Shows the task on its new day right away (and back, if saving failed)
  onDated: (taskId: number, dueDate: string | null) => void
  // Another user moved the task first, or saving failed: fetch the list again
  onConflict: () => void
  onCreateTask: (title: string, desc: string, dueDate: string) => Promise<void>
  onUpdateTask: (task: PlannerTask, title: string, desc: string) => Promise<void>
  canEdit: boolean
  // New positions of the tasks of one day
  onReordered: (tasks: PlannerTask[]) => void
}

const UNSCHEDULED = 'unscheduled'
type DropZone = Day | typeof UNSCHEDULED

const zoneOf = (task: PlannerTask): DropZone => dayOf(task.dueDate) ?? UNSCHEDULED

// The tasks of a Weekly list, one column per day from Monday to Sunday, and
// the tasks with no day below. Dragging a task to a day plans it on that day;
// dropping it on another task also places it in the day's order.
function WeeklyView({
  tasks,
  onToggle,
  onDelete,
  onDated,
  onConflict,
  onCreateTask,
  onUpdateTask,
  onReordered,
  canEdit,
}: WeeklyViewProps) {
  const { t, i18n } = useTranslation()
  const [monday, setMonday] = useState(() => startOfWeek(today()))
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [hovered, setHovered] = useState<DropZone | null>(null)
  const [hoveredTaskId, setHoveredTaskId] = useState<number | null>(null)
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null)
  const [selectedDay, setSelectedDay] = useState<Day | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')

  const days = weekDays(monday)
  const currentDay = today()
  const tasksOf = (zone: DropZone) => tasks.filter((task) => zoneOf(task) === zone).sort(byPosition)
  const dayName = (day: Day) =>
    formatDay(day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })

  function endDrag() {
    setDraggedId(null)
    setHovered(null)
    setHoveredTaskId(null)
  }

  // Plans the task on another day. False when the change was not saved.
  async function moveToZone(task: PlannerTask, zone: DropZone) {
    const previous = task.dueDate ?? null
    const dueDate = zone === UNSCHEDULED ? null : dueDateFor(zone)
    onDated(task.id, dueDate)

    const saved = await saveTaskDueDate(task.id, dueDate, previous)
    if (saved === 'saved') return true
    if (saved === 'conflict') onConflict()
    else onDated(task.id, previous)
    return false
  }

  // Dropped on the day itself: changes the day, keeps the task's position
  async function dropOnZone(zone: DropZone) {
    const task = tasks.find((item) => item.id === draggedId)
    endDrag()
    if (!task || !canEdit || zoneOf(task) === zone) return
    await moveToZone(task, zone)
  }

  // Dropped on a task: changes the day if needed, then places it in that day's order
  async function dropOnTaskOf(zone: DropZone, targetTaskId: number) {
    const task = tasks.find((item) => item.id === draggedId)
    endDrag()
    if (!task || !canEdit || task.id === targetTaskId) return

    const dayTasks = tasksOf(zone)
    const sameDay = zoneOf(task) === zone
    if (!sameDay && !(await moveToZone(task, zone))) return

    const placed = sameDay
      ? task
      : { ...task, dueDate: zone === UNSCHEDULED ? null : dueDateFor(zone) }
    const reordered = dropOnTask(dayTasks, placed, targetTaskId)
    onReordered(reordered)

    // `before` is what the user saw: the task still at its old place
    const saved = await saveTaskMoves(reordered, sameDay ? dayTasks : [...dayTasks, task])
    if (saved.status !== 'saved') onConflict()
  }

  function openNewTask(day: Day) {
    if (!canEdit) return
    setEditingTask(null)
    setSelectedDay(day)
    setTaskTitle('')
    setTaskDesc('')
  }

  function openEditTask(task: PlannerTask) {
    if (!canEdit) return
    setEditingTask(task)
    setSelectedDay(null)
    setTaskTitle(task.title)
    setTaskDesc(task.desc ?? '')
  }

  function closeModal() {
    setEditingTask(null)
    setSelectedDay(null)
    setTaskTitle('')
    setTaskDesc('')
  }

  // Editing keeps a short imported title left unchanged; a new title needs 3 letters
  const titleValid = editingTask
    ? isValidTitleEdit(taskTitle, editingTask.title)
    : isValidTitle(taskTitle)
  const showTitleError = taskTitle.trim() !== '' && !titleValid

  async function saveTask() {
    if (!titleValid) return
    if (editingTask) await onUpdateTask(editingTask, taskTitle.trim(), taskDesc)
    else if (selectedDay) await onCreateTask(taskTitle.trim(), taskDesc, dueDateFor(selectedDay))
    closeModal()
  }

  function deleteEditedTask() {
    if (!editingTask) return
    onDelete(editingTask.id)
    closeModal()
  }

  const dropZoneProps = (zone: DropZone) => ({
    onDragOver: (event: React.DragEvent) => {
      if (!canEdit) return
      event.preventDefault()
      setHovered(zone)
    },
    onDragLeave: () => setHovered(null),
    onDrop: (event: React.DragEvent) => {
      event.preventDefault()
      void dropOnZone(zone)
    },
  })

  const renderTask = (task: PlannerTask) => (
    <div
      key={task.id}
      draggable={canEdit}
      onDragStart={() => setDraggedId(task.id)}
      onDragEnd={endDrag}
      onDragOver={(event) => {
        if (!canEdit) return
        event.preventDefault()
        event.stopPropagation()
        setHoveredTaskId(task.id)
      }}
      onDragLeave={() => setHoveredTaskId(null)}
      onDrop={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void dropOnTaskOf(zoneOf(task), task.id)
      }}
      className={`flex items-start gap-2 rounded-lg border bg-base-100 p-2.5 shadow-sm transition-all ${
        canEdit ? 'cursor-grab hover:border-primary/40' : ''
      } ${
        hoveredTaskId === task.id && draggedId !== task.id
          ? 'border-green-500 bg-green-500/10'
          : 'border-base-content/10'
      } ${draggedId === task.id ? 'opacity-40' : ''}`}
    >
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        disabled={!canEdit}
        aria-pressed={task.status}
        aria-label={t('plannerPage.weekly.toggle', { title: task.title })}
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors disabled:cursor-default ${
          task.status
            ? 'border-green-500 bg-green-500 text-white'
            : 'border-base-content/30 bg-base-100 hover:border-green-500'
        }`}
      >
        {task.status && <span className="text-xs font-bold">✓</span>}
      </button>
      <button
        type="button"
        className="min-w-0 flex-1 text-left disabled:cursor-default"
        onClick={() => openEditTask(task)}
        disabled={!canEdit}
      >
        <span
          className={`block wrap-anywhere text-sm font-semibold ${task.status ? 'text-base-content/40 line-through' : ''}`}
        >
          {task.title}
        </span>
        {task.desc?.trim() && (
          <span className="mt-1 line-clamp-3 block text-xs text-base-content/60">{task.desc}</span>
        )}
      </button>
    </div>
  )

  const unscheduled = tasksOf(UNSCHEDULED)
  const modalOpen = selectedDay !== null || editingTask !== null

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-2">
      <div className="flex flex-col items-center gap-2">
        <div className="grid w-full max-w-fit grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-center">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            onClick={() => setMonday(addDays(monday, -7))}
            aria-label={t('plannerPage.weekly.previous')}
            title={t('plannerPage.weekly.previous')}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-0 text-center text-sm font-semibold wrap-anywhere sm:text-base">
            {formatDay(days[0], i18n.language, { day: 'numeric', month: 'short' })}
            {' – '}
            {formatDay(days[6], i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            onClick={() => setMonday(addDays(monday, 7))}
            aria-label={t('plannerPage.weekly.next')}
            title={t('plannerPage.weekly.next')}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm col-span-3 justify-self-center"
            onClick={() => setMonday(startOfWeek(currentDay))}
            disabled={monday === startOfWeek(currentDay)}
          >
            {t('plannerPage.weekly.thisWeek')}
          </button>
        </div>
        {canEdit && (
          <p className="text-xs text-base-content/50">{t('plannerPage.weekly.addHint')}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((day) => {
          const dayTasks = tasksOf(day)
          const isToday = day === currentDay
          return (
            <section
              key={day}
              {...dropZoneProps(day)}
              onDoubleClick={() => openNewTask(day)}
              aria-label={dayName(day)}
              className={`flex min-h-[200px] flex-col gap-2 rounded-xl border-2 p-3 transition-colors md:min-h-[380px] ${
                hovered === day
                  ? 'border-green-500 bg-green-500/15'
                  : isToday
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-transparent bg-base-200'
              }`}
            >
              <header className="flex items-start justify-between gap-2">
                <div>
                  <p
                    className={`text-xs font-semibold uppercase tracking-wide ${isToday ? 'text-primary' : 'text-base-content/60'}`}
                  >
                    {formatDay(day, i18n.language, { weekday: 'short' })}
                  </p>
                  <p className="flex items-baseline gap-2">
                    <span className={`text-2xl font-bold ${isToday ? 'text-primary' : ''}`}>
                      {formatDay(day, i18n.language, { day: 'numeric' })}
                    </span>
                    {isToday && (
                      <span className="badge badge-primary badge-sm">
                        {t('plannerPage.weekly.today')}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {dayTasks.length > 0 && (
                    <span
                      className="badge badge-ghost badge-sm"
                      title={t('plannerPage.weekly.taskCount', { count: dayTasks.length })}
                    >
                      {dayTasks.length}
                    </span>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-square"
                      onClick={() => openNewTask(day)}
                      aria-label={t('plannerPage.weekly.addTask', { day: dayName(day) })}
                      title={t('plannerPage.weekly.addTask', { day: dayName(day) })}
                    >
                      <Plus size={16} />
                    </button>
                  )}
                </div>
              </header>
              {dayTasks.length === 0 ? (
                <p className="mt-2 text-center text-xs text-base-content/40">
                  {t('plannerPage.weekly.emptyDay')}
                </p>
              ) : (
                dayTasks.map(renderTask)
              )}
            </section>
          )
        })}
      </div>

      <section
        {...dropZoneProps(UNSCHEDULED)}
        className={`flex flex-col gap-2 rounded-xl border-2 border-dashed p-3 transition-colors ${
          hovered === UNSCHEDULED ? 'border-green-500 bg-green-500/15' : 'border-base-content/20'
        }`}
      >
        <h3 className="flex items-center gap-2 text-sm font-bold">
          {t('plannerPage.weekly.unscheduled')}
          {unscheduled.length > 0 && (
            <span className="badge badge-ghost badge-sm">{unscheduled.length}</span>
          )}
        </h3>
        {unscheduled.length === 0 ? (
          <p className="text-sm text-base-content/50">{t('plannerPage.weekly.unscheduledEmpty')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {unscheduled.map(renderTask)}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeModal}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="weekly-task-dialog-title"
            className="w-full max-w-sm rounded-xl bg-base-100 p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 id="weekly-task-dialog-title" className="text-lg font-bold">
                {editingTask
                  ? t('plannerPage.weekly.editTask')
                  : t('plannerPage.weekly.newTask', {
                      day: selectedDay ? dayName(selectedDay) : '',
                    })}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                onClick={closeModal}
                aria-label={t('plannerPage.weekly.close')}
                title={t('plannerPage.weekly.close')}
              >
                <X size={18} />
              </button>
            </div>

            <label htmlFor="weekly-task-title" className="text-sm font-semibold">
              {t('plannerPage.weekly.titleLabel')}
            </label>
            <input
              id="weekly-task-title"
              autoFocus
              className="input input-bordered mb-3 w-full"
              value={taskTitle}
              maxLength={TITLE_MAX_LENGTH}
              aria-invalid={showTitleError}
              aria-describedby={showTitleError ? 'weekly-task-title-error' : undefined}
              onChange={(event) => setTaskTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void saveTask()
                }
              }}
              placeholder={t('plannerPage.weekly.titlePlaceholder')}
            />
            {showTitleError && (
              <p
                id="weekly-task-title-error"
                className="-mt-2 mb-3 text-xs text-error"
                role="alert"
              >
                {t('planner.errors.titleLength')}
              </p>
            )}

            <label htmlFor="weekly-task-desc" className="text-sm font-semibold">
              {t('plannerPage.weekly.descriptionLabel')}
            </label>
            <textarea
              id="weekly-task-desc"
              className="textarea textarea-bordered w-full"
              rows={3}
              value={taskDesc}
              onChange={(event) => setTaskDesc(event.target.value)}
              placeholder={t('plannerPage.weekly.descriptionPlaceholder')}
            />

            <div className="mt-4 flex justify-between">
              {editingTask ? (
                <button
                  type="button"
                  className="btn btn-error btn-outline btn-sm"
                  onClick={deleteEditedTask}
                >
                  {t('plannerPage.weekly.deleteButton')}
                </button>
              ) : (
                <div />
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void saveTask()}
                disabled={!titleValid}
              >
                {t('plannerPage.weekly.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default WeeklyView
