// Order of the tasks inside one day (or the "no day yet" zone) of the Weekly view

type Placed = { id: number; position: number | null }

// Display order: the saved position, then creation order for equal positions
export function byPosition(a: Placed, b: Placed) {
  return (a.position ?? 0) - (b.position ?? 0) || a.id - b.id
}

/**
 * The tasks of a day once `dragged` is dropped on the task `targetId` of that day,
 * numbered 0..n. Within the same day, a task moved down lands after the target and
 * a task moved up lands before it (as in the To-Do list). A task coming from
 * another day lands before the target.
 */
export function dropOnTask<T extends Placed>(
  dayTasks: readonly T[],
  dragged: T,
  targetId: number,
): T[] {
  const ordered = [...dayTasks].sort(byPosition)
  const fromIndex = ordered.findIndex((task) => task.id === dragged.id)
  const targetIndex = ordered.findIndex((task) => task.id === targetId)

  const rest = ordered.filter((task) => task.id !== dragged.id)
  let index = rest.findIndex((task) => task.id === targetId)
  if (index === -1) index = rest.length
  else if (fromIndex !== -1 && fromIndex < targetIndex) index += 1

  rest.splice(index, 0, dragged)
  return rest.map((task, position) => ({ ...task, position }))
}
