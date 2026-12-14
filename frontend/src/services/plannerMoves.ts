import Conf from '../config'
import { authenticatedFetch } from '../utils/authenticatedFetch'

// A task as the planner page places it (order, and column on a Kanban)
export type PlacedTask = { id: number; position: number | null; column: string | null }

export type TaskMove = {
  id: number
  position: number | null
  column: string | null
  // Where the task was before the move; the server refuses the move (409) when
  // another user changed it since
  from?: { position: number | null; column: string | null }
}

export type SaveMovesResult<T> =
  | { status: 'saved' }
  // Another user moved first: the list's tasks as the server has them
  | { status: 'conflict'; tasks: T[] }
  | { status: 'failed' }

export function movesWithOrigin(
  updated: readonly PlacedTask[],
  before: readonly PlacedTask[],
): TaskMove[] {
  const previous = new Map(before.map((task) => [task.id, task]))

  return updated.map((task) => {
    const was = previous.get(task.id)
    return {
      id: task.id,
      position: task.position,
      column: task.column,
      from: was ? { position: was.position, column: was.column } : undefined,
    }
  })
}

// Saves the new order of a list; `before` is the list as the user saw it
export async function saveTaskMoves<T extends PlacedTask>(
  updated: readonly T[],
  before: readonly T[],
): Promise<SaveMovesResult<T>> {
  try {
    const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/updateTasksPositions`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tasks: movesWithOrigin(updated, before) }),
    })

    if (response.status === 409) {
      const body = (await response.json()) as { tasks?: T[] }
      return { status: 'conflict', tasks: body.tasks ?? [] }
    }
    if (!response.ok) {
      console.error('Error updating task positions.')
      return { status: 'failed' }
    }
    return { status: 'saved' }
  } catch (error) {
    console.error(error)
    return { status: 'failed' }
  }
}

export type SaveDueDateResult = 'saved' | 'conflict' | 'failed'

// Plans a task on another day of the Weekly view (null: unscheduled). `from` is
// the due date the user saw: 'conflict' when another user changed it since.
export async function saveTaskDueDate(
  id: number,
  dueDate: string | null,
  from: string | null,
): Promise<SaveDueDateResult> {
  try {
    const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/updateTaskDueDate`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, dueDate, from }),
    })

    if (response.status === 409) return 'conflict'
    if (!response.ok) {
      console.error('Error updating the task due date.')
      return 'failed'
    }
    return 'saved'
  } catch (error) {
    console.error(error)
    return 'failed'
  }
}
