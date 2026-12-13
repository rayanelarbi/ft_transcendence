import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import type { Models } from '../../prisma/contract.d'
import { canModifyList, canReadList } from './planner.ts'
import { createNotification, createNotifications } from './notifications.ts'

// Every write to a task goes through here, in one transaction that also saves
// who changed the task and when, and moves the list's modifiedAt forward. The
// list date is then the date of its latest change, whoever made it.
//
// The transaction first locks the list row (SELECT ... FOR NO KEY UPDATE): it is
// the mutex of the list. Two users changing the same list wait for each other,
// so a move never reads positions another move is writing.

type Tx = Parameters<Parameters<FastifyInstance['prisma']['transaction']>[0]>[0]
type TasksList = Models.public_TasksList
type Task = Models.public_Tasks

// conflict: the client moved tasks from positions another user has changed since
export type RefusalReason = 'not_found' | 'forbidden' | 'invalid' | 'conflict'

export type MutationResult<T> =
  | { ok: true; value: T; listId: number; modifiedAt: Temporal.Instant }
  | { ok: false; reason: RefusalReason }

// Thrown inside a transaction to roll it back and refuse the change
class MutationRefused extends Error {
  readonly reason: RefusalReason

  constructor(reason: RefusalReason) {
    super(reason)
    this.reason = reason
  }
}

//////// Pure helpers ////////

// What every change to a task writes
export function editStamp(userId: number, now: Temporal.Instant) {
  return { modifiedAt: now, modifiedBy: userId }
}

// Completing a task saves when and by whom; reopening it clears both
export function statusStamp(status: boolean, userId: number, now: Temporal.Instant) {
  return {
    ...editStamp(userId, now),
    status,
    completedAt: status ? now : null,
    completedBy: status ? userId : null,
  }
}

export function withTaskId(ids: readonly number[] | null, taskId: number) {
  const current = ids ?? []
  return current.includes(taskId) ? [...current] : [...current, taskId]
}

export function withoutTaskId(ids: readonly number[] | null, taskId: number) {
  return (ids ?? []).filter((id) => id !== taskId)
}

// Where the client saw the task before the move. Tasks without a position or
// column are sent as -1 and "none" by createTask, so null counts the same.
export type TaskPlace = { position: number | null; column: string | null }

export type TaskMove = { id: number; position: number; column: string; from?: TaskPlace }

function samePlace(a: TaskPlace, b: TaskPlace) {
  return (a.position ?? -1) === (b.position ?? -1) && (a.column ?? 'none') === (b.column ?? 'none')
}

// Moves whose task is no longer where the client saw it. Moves without `from`
// are not checked.
export function staleMoves(
  moves: readonly TaskMove[],
  current: readonly (Pick<Task, 'id'> & TaskPlace)[],
) {
  const byId = new Map(current.map((task) => [task.id, task]))
  return moves
    .filter((move) => {
      const task = byId.get(move.id)
      return move.from !== undefined && task !== undefined && !samePlace(move.from, task)
    })
    .map((move) => move.id)
}

// A move is valid when it names each task once, and every task is in the list
export function checkMoves(
  moves: readonly TaskMove[],
  tasksInList: readonly Pick<Task, 'id' | 'plannerId'>[],
  listId: number,
) {
  const ids = moves.map((move) => move.id)
  if (ids.length === 0 || new Set(ids).size !== ids.length) return false

  const found = new Map(tasksInList.map((task) => [task.id, task.plannerId]))
  return ids.every((id) => found.get(id) === listId)
}

//////// Transactions ////////

/**
 * Runs `run` in a transaction on a list the user may modify, after moving the
 * list's modifiedAt to now. Refuses when the list is gone or read-only for the
 * user; `run` refuses by throwing MutationRefused, which rolls everything back.
 */
async function mutateList<T>(
  app: FastifyInstance,
  listId: number,
  userId: number,
  run: (tx: Tx, list: TasksList, now: Temporal.Instant) => Promise<T>,
): Promise<MutationResult<T>> {
  let result: MutationResult<T>
  try {
    result = await app.prisma.transaction(async (tx) => {
      // The list mutex: held until the transaction ends
      const list = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
      if (!list) throw new MutationRefused('not_found')
      if (!canModifyList(list, userId)) throw new MutationRefused('forbidden')

      const now = Temporal.Now.instant()
      const touched = await tx.orm.public.TasksList.where({ id: listId }).update({ modifiedAt: now })
      if (!touched) throw new MutationRefused('not_found')

      const value = await run(tx, touched, now)
      return { ok: true as const, value, listId, modifiedAt: now }
    })
  } catch (error: unknown) {
    if (error instanceof MutationRefused) return { ok: false, reason: error.reason }
    throw error
  }

  // Only once committed: the others then fetch the list as it is now
  notifyListUpdated(app, listId, userId)
  return result
}

export function notifyListUpdated(app: FastifyInstance, listId: number, by: number) {
  app.plannerHub.send(listId, { type: 'list:updated', listId, by })
}

export function notifyListRemoved(app: FastifyInstance, listId: number) {
  app.plannerHub.send(listId, { type: 'list:removed', listId })
  app.plannerHub.closeRoom(listId)
}

// Same as mutateList, for the list of one task, with the task read in the transaction
async function mutateTask<T>(
  app: FastifyInstance,
  taskId: number,
  userId: number,
  run: (tx: Tx, task: Task, list: TasksList, now: Temporal.Instant) => Promise<T>,
): Promise<MutationResult<T>> {
  const found = await app.prisma.orm.public.Tasks.select('plannerId').where({ id: taskId }).first()
  if (!found) return { ok: false, reason: 'not_found' }

  return mutateList(app, found.plannerId, userId, async (tx, list, now) => {
    const task = await tx.orm.public.Tasks.where({ id: taskId, plannerId: list.id }).first()
    if (!task) throw new MutationRefused('not_found')
    return run(tx, task, list, now)
  })
}

//////// Mutations ////////

// A due date sent by a client: an ISO instant, or null for none.
// Returns undefined when it is neither.
export function parseDueDate(value: unknown): Temporal.Instant | null | undefined {
  if (value === null) return null
  if (typeof value !== 'string') return undefined
  try {
    return Temporal.Instant.from(value)
  } catch {
    return undefined
  }
}

export function sameDueDate(a: Temporal.Instant | null, b: Temporal.Instant | null) {
  if (a === null || b === null) return a === b
  return Temporal.Instant.compare(a, b) === 0
}

export type NewTask = {
  listId: number
  title: string
  description: string | null
  status: boolean
  position: number | null
  column: string | null
  dueDate: Temporal.Instant | null
  // who creates it: its first owner
  owner: string
  author: string //Adding author and changing owner after sending list
}

// Creates the task and adds it to the list in the same transaction
export function createTask(app: FastifyInstance, userId: number, input: NewTask) {
  return mutateList(app, input.listId, userId, async (tx, list, now) => {
    const task = await tx.orm.public.Tasks.create({
      plannerId: list.id,
      title: input.title,
      author: input.owner,
      description: input.description,
      createdAt: now,
      ...statusStamp(input.status, userId, now),
      position: input.position,
      column: input.column,
      dueDate: input.dueDate,
      private: true,
      owner: input.owner,
      ownerId: userId,
    })
    await tx.orm.public.TasksList.where({ id: list.id }).update({ tasks: withTaskId(list.tasks, task.id) })
    return task
  })
}

// Read and written under the same transaction, so two clicks cannot both read the old status
export function toggleTask(app: FastifyInstance, userId: number, taskId: number) {
  return mutateTask(app, taskId, userId, async (tx, task, _list, now) => {
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update(statusStamp(!task.status, userId, now))
    if (!updated) throw new MutationRefused('not_found')
    return updated
  })
}

export function renameTask(app: FastifyInstance, userId: number, taskId: number, title: string) {
  return mutateTask(app, taskId, userId, async (tx, task, _list, now) => {
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({ title, ...editStamp(userId, now) })
    if (!updated) throw new MutationRefused('not_found')
    return updated
  })
}

// Also removes the task from the list's task ids, which kept deleted ids before
export function deleteTask(app: FastifyInstance, userId: number, taskId: number) {
  return mutateTask(app, taskId, userId, async (tx, task, list) => {
    await tx.orm.public.Tasks.where({ id: task.id }).delete()
    await tx.orm.public.TasksList.where({ id: list.id }).update({ tasks: withoutTaskId(list.tasks, task.id) })
    return { id: task.id }
  })
}

const COLUMNS = ['todo', 'progress', 'done', 'none']

// What the task details dialog sends. A field left out keeps its value; the
// task is done when it is in the "done" column.
export type TaskDetails = {
  title?: string
  description?: string | null
  column?: string
  // null: nobody
  ownerId?: number | null
}

export function checkTaskDetails(details: TaskDetails) {
  if (details.title !== undefined && (typeof details.title !== 'string' || details.title.trim() === '')) return false
  if (details.description !== undefined && details.description !== null && typeof details.description !== 'string') return false
  if (details.column !== undefined && !COLUMNS.includes(details.column)) return false
  if (details.ownerId !== undefined && details.ownerId !== null && !Number.isInteger(details.ownerId)) return false
  return true
}

/**
 * Saves the task details dialog. The task stays in its list and keeps its
 * position; the owner must be someone who can open the list.
 */
export function updateTaskDetails(app: FastifyInstance, userId: number, taskId: number, details: TaskDetails) {
  if (!checkTaskDetails(details)) return Promise.resolve({ ok: false as const, reason: 'invalid' as const })

  return mutateTask(app, taskId, userId, async (tx, task, list, now) => {
    let owner = {}
    if (details.ownerId === null) owner = { ownerId: null, owner: null }
    else if (details.ownerId !== undefined && details.ownerId !== task.ownerId) {
      if (!canReadList(list, details.ownerId)) throw new MutationRefused('invalid')
      const user = await tx.orm.public.User.select('id', 'username').where({ id: details.ownerId }).first()
      if (!user) throw new MutationRefused('invalid')
      owner = { ownerId: user.id, owner: user.username }
    }

    const done = details.column === undefined ? task.status : details.column === 'done'
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({
        ...(details.title !== undefined ? { title: details.title } : {}),
        ...(details.description !== undefined ? { description: details.description } : {}),
        ...(details.column !== undefined ? { column: details.column } : {}),
        ...owner,
        ...(done !== task.status ? statusStamp(done, userId, now) : editStamp(userId, now)),
      })
    if (!updated) throw new MutationRefused('not_found')
    return updated
  })
}

export type Permission = 'allowedToRead' | 'allowedToModify'

// The list's ids once the user is added to or removed from one permission
export function withPermission(
  list: Pick<TasksList, 'allowedToRead' | 'allowedToModify'>,
  permission: Permission,
  userId: number,
  granted: boolean,
) {
  const ids = list[permission].filter((id) => id !== userId)
  return { [permission]: granted ? [...ids, userId] : ids }
}

/**
 * Grants or removes read or modify access to a list. Only its owner may, and
 * the owner's own access cannot be removed.
 */
// export async function changePermission(
//   app: FastifyInstance,
//   userId: number,
//   listId: number,
//   memberId: number,
//   permission: Permission,
//   granted: boolean,
// ): Promise<MutationResult<TasksList>> {
//   if (permission !== 'allowedToRead' && permission !== 'allowedToModify') return { ok: false, reason: 'invalid' }
//   if (!Number.isInteger(memberId) || typeof granted !== 'boolean') return { ok: false, reason: 'invalid' }

//   let result: MutationResult<TasksList>
//   try {
//     result = await app.prisma.transaction(async (tx) => {
//       const list = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
//       if (!list) throw new MutationRefused('not_found')
//       if (list.ownerId !== userId) throw new MutationRefused('forbidden')
//       if (memberId === list.ownerId) throw new MutationRefused('invalid')
//       if (granted && !(await tx.orm.public.User.select('id').where({ id: memberId }).first()))
//         throw new MutationRefused('invalid')

//       const now = Temporal.Now.instant()
//       const updated = await tx.orm.public.TasksList
//         .where({ id: listId })
//         .update({ ...withPermission(list, permission, memberId, granted), modifiedAt: now })
//       if (!updated) throw new MutationRefused('not_found')
//       return { ok: true as const, value: updated, listId, modifiedAt: now }
//     })
//   } catch (error: unknown) {
//     if (error instanceof MutationRefused) return { ok: false, reason: error.reason }
//     throw error
//   }

//   notifyListUpdated(app, listId, userId)
//   return result
// }

export function listTasksInOrder(app: FastifyInstance, listId: number) {
  return app.prisma.orm.public.Tasks
    .where({ plannerId: listId })
    .orderBy((task) => task.position.asc())
    .all()
}


  export async function changePermission(
    app: FastifyInstance,
    userId: number,
    listId: number,
    memberId: number,
    permission: Permission,
    granted: boolean,
  ): Promise<MutationResult<TasksList>> {

    if (permission !== 'allowedToRead' && permission !== 'allowedToModify')
      return { ok: false, reason: 'invalid' }

    if (
      !Number.isInteger(memberId) ||
      !Number.isInteger(listId) ||
      typeof granted !== 'boolean'
    )
      return { ok: false, reason: 'invalid' }

    let result: MutationResult<TasksList>

    try {
      result = await app.prisma.transaction(async (tx) => {

        const list = await tx.orm.public.TasksList
          .where({ id: listId })
          .forNoKeyUpdate()
          .first()

        if (!list)
          throw new MutationRefused('not_found')

        // Seul le propriétaire peut modifier les permissions
        if (list.ownerId !== userId)
          throw new MutationRefused('forbidden')

        // Le propriétaire ne peut pas être retiré de sa propre liste
        if (memberId === list.ownerId)
          throw new MutationRefused('invalid')

        // Vérification de l'existence de l'utilisateur
        if (
          granted &&
          !(await tx.orm.public.User
            .select('id')
            .where({ id: memberId })
            .first())
        ) {
          throw new MutationRefused('invalid')
        }

        const now = Temporal.Now.instant()

        // if not allowedToRead, remove all rights
        if (permission === 'allowedToRead' && !granted) {

          const updatedRead = await tx.orm.public.TasksList
            .where({ id: listId })
            .update({
              ...withPermission(list, 'allowedToRead', memberId, false),
              modifiedAt: now
            })

          if (!updatedRead)
            throw new MutationRefused('not_found')

          const updated = await tx.orm.public.TasksList
            .where({ id: listId })
            .update({
              ...withPermission(updatedRead, 'allowedToModify', memberId, false),
              modifiedAt: now
            })

          if (!updated)
            throw new MutationRefused('not_found')

          return {
            ok: true as const,
            value: updated,
            listId,
            modifiedAt: now
          }
        }

        // Add/remove permission
        const updated = await tx.orm.public.TasksList
          .where({ id: listId })
          .update({
            ...withPermission(list, permission, memberId, granted),
            modifiedAt: now
          })

        if (!updated)
          throw new MutationRefused('not_found')

        return {
          ok: true as const,
          value: updated,
          listId,
          modifiedAt: now
        }
      })

    } catch (error: unknown) {
      if (error instanceof MutationRefused)
        return { ok: false, reason: error.reason }

      throw error
    }

    if (result.ok)
    {
      notifyListUpdated(app, listId, userId)
       await createNotification(app, {
                        recipientId: memberId,
                        actorId: userId,
                        type: 'LIST_PERMS_UPDATED',
                        resourceType: 'list',
                        resourceId: listId,
                        })
    }
    return result
  }


/**
 * Moves tasks of one list (order and Kanban column); all or nothing.
 * Under the list lock, refuses with 'conflict' when a task is no longer where
 * the client saw it: another user moved it first. The answer then carries the
 * list's tasks as they are, for the client to show instead of its own order.
 */
export async function moveTasks(app: FastifyInstance, userId: number, moves: readonly TaskMove[]) {
  const first = moves[0]
  if (!first) return { ok: false as const, reason: 'invalid' as const }

  const found = await app.prisma.orm.public.Tasks.select('plannerId').where({ id: first.id }).first()
  if (!found) return { ok: false as const, reason: 'not_found' as const }

  const result = await mutateList(app, found.plannerId, userId, async (tx, list, now) => {
    const ids = moves.map((move) => move.id)
    const tasks = await tx.orm.public.Tasks
      .select('id', 'plannerId', 'position', 'column')
      .where((task) => task.id.in(ids))
      .all()
    if (!checkMoves(moves, tasks, list.id)) throw new MutationRefused('invalid')
    if (staleMoves(moves, tasks).length > 0) throw new MutationRefused('conflict')

    for (const move of moves) {
      await tx.orm.public.Tasks
        .where({ id: move.id })
        .update({ position: move.position, column: move.column, ...editStamp(userId, now) })
    }
    return { moved: moves.length }
  })

  if (!result.ok && result.reason === 'conflict')
    return { ...result, tasks: await listTasksInOrder(app, found.plannerId) }
  return result
}

/**
 * Plans the task on another day of the Weekly view (null: unscheduled). With
 * `from`, the due date the client saw, refuses with 'conflict' when another
 * user changed it since.
 */
export function setTaskDueDate(
  app: FastifyInstance,
  userId: number,
  taskId: number,
  dueDate: Temporal.Instant | null,
  from?: Temporal.Instant | null,
) {
  return mutateTask(app, taskId, userId, async (tx, task, _list, now) => {
    if (from !== undefined && !sameDueDate(from, task.dueDate)) throw new MutationRefused('conflict')

    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({ dueDate, ...editStamp(userId, now) })
    if (!updated) throw new MutationRefused('not_found')
    return updated
  })
}

export async function renameList(app: FastifyInstance, userId: number, listId: number, title: string) {
  let recipientIds: number[] = []
  const result = await mutateList(app, listId, userId, async (tx, list) => {
    recipientIds = [list.ownerId, ...(list.allowedToRead ?? [])]
    const updated = await tx.orm.public.TasksList.where({ id: list.id }).update({ title })
    if (!updated) throw new MutationRefused('not_found')
    return updated
  })

  if (result.ok) {
    await createNotifications(app, recipientIds, {
      actorId: userId,
      type: 'LIST_RENAMED',
      resourceType: 'list',
      resourceId: listId,
    })
  }

  return result
}

/**
 * Deletes a list and its tasks together. Tasks.plannerId has no foreign key,
 * so the tasks would otherwise stay behind. Under the list lock, a task being
 * added at the same moment either lands before (and is deleted) or finds the
 * list gone.
 */
export async function removeList(app: FastifyInstance, userId: number, listId: number): Promise<MutationResult<{ id: number; tasks: number }>> {
  let result: MutationResult<{ id: number; tasks: number }>
  try {
    result = await app.prisma.transaction(async (tx) => {
      const list = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
      if (!list) throw new MutationRefused('not_found')
      if (!canModifyList(list, userId)) throw new MutationRefused('forbidden')

      const tasks = await tx.orm.public.Tasks.where({ plannerId: listId }).deleteAndCount()
      const deleted = await tx.orm.public.TasksList.where({ id: listId }).delete()
      if (!deleted) throw new MutationRefused('not_found')
      return { ok: true as const, value: { id: listId, tasks }, listId, modifiedAt: Temporal.Now.instant() }
    })
  } catch (error: unknown) {
    if (error instanceof MutationRefused) return { ok: false, reason: error.reason }
    throw error
  }

  notifyListRemoved(app, listId)
  return result
}
