import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { saveTaskDueDate, saveTaskMoves } from '../../services/plannerMoves'
import { addDays, dayOf, dueDateFor, formatDay, startOfWeek, today, weekDays, type Day } from '../../utils/week'

// export type WeeklyTask = {
//   id: number
//   title: string
//   desc?: string
//   status: boolean
//   dueDate?: string | null
// }

export type WeeklyTask = {
  id: number
  plannerId: number
  title: string
  desc: string
  status: boolean
  position: number
  column: "todo" | "progress" | "done" | "none"
  ownerId: number | null
  owner: string | null
  createdAt: string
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

  //update for doubleClick:
  onCreateTask: (title: string, desc: string, dueDate: string) => Promise<void>
  onUpdateTask: (task: WeeklyTask, title: string, desc: string) => Promise<void>
  canEdit: boolean
  onReordered: (tasks: WeeklyTask[]) => void
}

const UNSCHEDULED = 'unscheduled'
type DropZone = Day | typeof UNSCHEDULED

// The tasks of a Weekly list, one column per day from Monday to Sunday, and
// the tasks with no day below. Dragging a task to a day plans it on that day.
function WeeklyView({ tasks, onToggle, onDelete, onDated, onConflict, onCreateTask, onUpdateTask, onReordered, canEdit}: WeeklyViewProps) {
  const { t, i18n } = useTranslation()
  const [monday, setMonday] = useState(() => startOfWeek(today()))
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [hovered, setHovered] = useState<DropZone | null>(null)
  const [editingTask, setEditingTask] = useState<WeeklyTask | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [taskTitle, setTaskTitle] = useState("")
  const [taskDesc, setTaskDesc] = useState("")
  const [hoveredTaskId, setHoveredTaskId] = useState<number | null>(null)

  const days = weekDays(monday)
  const currentDay = today()
  // const tasksOf = (zone: DropZone) => tasks
  //   .filter((task) => (dayOf(task.dueDate) ?? UNSCHEDULED) === zone)
  //   .sort((a, b) => Number(a.status) - Number(b.status) || a.id - b.id)
  const tasksOf = (zone: DropZone) => tasks
    .filter((task) => (dayOf(task.dueDate) ?? UNSCHEDULED) === zone)
    .sort((a, b) =>Number(a.status) - Number(b.status) || (a.position ?? 0) - (b.position ?? 0)
  )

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

  async function handleTaskDrop(zone: DropZone, targetTaskId: number) {
    if (draggedId === null || draggedId === targetTaskId) return

    const before = tasksOf(zone)
    const updated = [...before]

    const fromIndex = updated.findIndex(t => t.id === draggedId)
    const toIndex = updated.findIndex(t => t.id === targetTaskId)

    if (fromIndex === -1 || toIndex === -1) return

    const [movedTask] = updated.splice(fromIndex, 1)
    updated.splice(toIndex, 0, movedTask)

    const reordered = updated.map((task, index) => ({
      ...task,
      position: index
    }))

    // Mise à jour visuelle immédiate
    onReordered(reordered)

    // Sauvegarde backend
    const saved = await saveTaskMoves(reordered, before)

    if (saved.status === 'conflict') {
      onConflict()
    }

    setDraggedId(null)
    setHoveredTaskId(null)
  }

  function openNewTask(day: Day) {
    if (!canEdit) return

    setSelectedDay(dueDateFor(day))
    setEditingTask(null)
    setTaskTitle("")
    setTaskDesc("")
  }

  function openEditTask(task: WeeklyTask) {
    if (!canEdit) return

    setEditingTask(task)
    setSelectedDay(task.dueDate ?? null)
    setTaskTitle(task.title)
    setTaskDesc((task as WeeklyTask & { desc?: string }).desc ?? "")
  }

  async function saveTask() {
    if (!taskTitle.trim()) return

    if (editingTask) {
      await onUpdateTask(editingTask, taskTitle, taskDesc)
    } else if (selectedDay) {
      await onCreateTask(taskTitle, taskDesc, selectedDay)
    }

    setEditingTask(null)
    setSelectedDay(null)
    setTaskTitle("")
    setTaskDesc("")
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
        onDragOver={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setHoveredTaskId(task.id)
        }}
      onDragLeave={() => setHoveredTaskId(null)}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void handleTaskDrop(
          dayOf(task.dueDate) ?? UNSCHEDULED,
          task.id
        )
      }}
      key={task.id}
      draggable
      onDragStart={() => setDraggedId(task.id)}
      onDragEnd={() => { setDraggedId(null); setHovered(null) }}
      className={`flex items-center gap-2 bg-base-100 p-2 rounded-lg shadow cursor-grab ${hoveredTaskId === task.id ? 'border-2 border-green-500' : ''} ${draggedId === task.id ? 'opacity-40' : ''}`}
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
      <div
        className="flex-1 min-w-0 cursor-pointer"
        onClick={() => openEditTask(task)}
      >
        <p className={`font-semibold break-words text-sm ${
          task.status ? 'line-through text-gray-400' : ''
        }`}>
          {task.title}
        </p>

        {task.desc?.trim() && (
          <p className="text-xs text-gray-500 mt-1 line-clamp-3">
            {task.desc}
          </p>
        )}
      </div>
      {/* <button
        type="button"
        onClick={() => onDelete(task.id)}
        aria-label={t('plannerPage.weekly.delete', { title: task.title })}
        className="shrink-0 text-red-500"
      >
        🗑️
      </button> */}
    </div>
  )


//   const renderTask = (task: WeeklyTask) => (
//   <div
//     key={task.id}
//     draggable
//     onDragStart={() => setDraggedId(task.id)}
//     onDragEnd={() => {
//       setDraggedId(null)
//       setHovered(null)
//       setHoveredTaskId(null)
//     }}
//     onDragOver={(e) => {
//       e.preventDefault()
//       e.stopPropagation()
//       setHoveredTaskId(task.id)
//     }}
//     onDragLeave={() => setHoveredTaskId(null)}
//     onDrop={(e) => {
//       e.preventDefault()
//       e.stopPropagation()
//       void handleTaskDrop(
//         dayOf(task.dueDate) ?? UNSCHEDULED,
//         task.id
//       )
//     }}
//     className={`flex items-center gap-3 bg-base-100 p-3 rounded-xl shadow cursor-grab transition-all ${
//       draggedId === task.id ? 'opacity-40' : ''
//     } ${
//       hoveredTaskId === task.id ? 'border-2 border-green-500' : ''
//     }`}
//   >
//     <button
//       type="button"
//       onClick={() => onToggle(task.id)}
//       aria-pressed={task.status}
//       aria-label={t('plannerPage.weekly.toggle', { title: task.title })}
//       className={`shrink-0 w-6 h-6 rounded-md border-2 flex items-center justify-center ${
//         task.status
//           ? 'bg-green-500 border-green-500 text-white'
//           : 'bg-white border-gray-400 hover:border-green-500'
//       }`}
//     >
//       {task.status && <span className="text-sm font-bold">✓</span>}
//     </button>

//     <span className={`flex-1 min-w-0 break-words text-base font-medium ${
//       task.status ? 'line-through text-gray-400' : ''
//     }`}>
//       {task.title}
//     </span>

//     <button
//       type="button"
//       onClick={() => onDelete(task.id)}
//       aria-label={t('plannerPage.weekly.delete', { title: task.title })}
//       className="shrink-0 text-red-500 hover:text-red-700 text-lg"
//     >
//       🗑️
//     </button>
//   </div>
// )

  const unscheduled = tasksOf(UNSCHEDULED)

  return (
   <div className="flex flex-col gap-6 w-full max-w-[1600px] mx-auto px-2">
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        {days.map((day) => (
          <section key={day} {...dropZoneProps(day)} onDoubleClick={() => openNewTask(day)}
            className={`rounded-xl p-3 min-h-[220px] md:min-h-[400px] flex flex-col gap-3 transition-colors ${zoneClass(day)}`}>
            <h3 className={`text-center text-sm font-bold ${day === currentDay ? 'text-green-500' : ''}`}>
              <span className="capitalize">{formatDay(day, i18n.language, { weekday: 'short' })}</span>
              {' '}
              {formatDay(day, i18n.language, { day: 'numeric' })}
            </h3>
            {tasksOf(day).map(renderTask)}
          </section>
        ))}
      </div>

      {(selectedDay || editingTask) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-base-100 p-5 rounded-xl shadow-xl w-full max-w-sm">

            <div className="flex justify-between mb-4">
              <h3 className="font-bold text-lg">
                {editingTask ? "Edit task" : "New task"}
              </h3>

              <button
                type="button"
                onClick={() => {
                  setEditingTask(null)
                  setSelectedDay(null)
                }}
              >
                ✕
              </button>
            </div>

            <label className="text-sm font-semibold">Title</label>
            <input
              autoFocus
              className="input input-bordered w-full mb-3"
              value={taskTitle}
              onChange={e => setTaskTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  void saveTask()
                }
              }}
              placeholder="Task title..."
            />

            <label className="text-sm font-semibold">Description</label>
            <textarea
              className="textarea textarea-bordered w-full"
              rows={3}
              value={taskDesc}
              onChange={e => setTaskDesc(e.target.value)}
              placeholder="Description..."
            />

            <div className="flex justify-between mt-4">

              {editingTask ? (
                <button
                  type="button"
                  className="btn btn-error btn-outline btn-sm"
                  onClick={() => {
                    onDelete(editingTask.id)
                    setEditingTask(null)
                  }}
                >
                  Delete
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void saveTask()}
              >
                Save
              </button>

            </div>
          </div>
        </div>
      )}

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
