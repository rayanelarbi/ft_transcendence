import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import type { Models } from '../../prisma/contract.d'
import {
  canModifyList,
  canReadList,
  toSharedList,
  withAccess,
  withOwnerName,
  withOwnerNames,
  type ListWithAccess,
  type SharedList,
} from './planner.ts'
import { createNotification, createNotifications } from './notifications.ts'

// Every write to a task goes through here, in one transaction that also saves
// who changed the task and when, and moves the list's modifiedAt forward. The
// list date is then the date of its latest change, whoever made it.
//
// The transaction first locks the list row (SELECT ... FOR NO KEY UPDATE): it is
// the mutex of the list. Two users changing the same list wait for each other,
// so a move never reads positions another move is writing.

type Tx = Parameters<Parameters<FastifyInstance['prisma']['transaction']>[0]>[0]
// The stored columns only, without the relations the contract adds
// A list row with who can read and modify it (see withAccess)
type TasksList = ListWithAccess
type Task = Omit<Models.public_Tasks, 'list' | 'assignee' | 'modifier' | 'completer'>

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
      const locked = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
      if (!locked) throw new MutationRefused('not_found')
      // Read under the lock: changePermission takes the same lock to change members
      const list = await withAccess(tx, locked)
      if (!canModifyList(list, userId)) throw new MutationRefused('forbidden')

      const now = Temporal.Now.instant()
      const touched = await tx.orm.public.TasksList.where({ id: listId }).update({ modifiedAt: now })
      if (!touched) throw new MutationRefused('not_found')

      const value = await run(tx, { ...list, ...touched }, now)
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
}

// Creates the task under the list lock, assigned to who creates it
export function createTask(app: FastifyInstance, userId: number, input: NewTask) {
  return mutateList(app, input.listId, userId, async (tx, list, now) => {
    const task = await tx.orm.public.Tasks.create({
      plannerId: list.id,
      title: input.title.trim(),
      description: input.description,
      createdAt: now,
      ...statusStamp(input.status, userId, now),
      position: input.position,
      column: input.column,
      dueDate: input.dueDate,
      private: true,
      ownerId: userId,
    })
    return withOwnerName(tx, task)
  })
}

// Read and written under the same transaction, so two clicks cannot both read the old status
export function toggleTask(app: FastifyInstance, userId: number, taskId: number) {
  return mutateTask(app, taskId, userId, async (tx, task, _list, now) => {
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update(statusStamp(!task.status, userId, now))
    if (!updated) throw new MutationRefused('not_found')
    return withOwnerName(tx, updated)
  })
}

export function renameTask(app: FastifyInstance, userId: number, taskId: number, title: string) {
  return mutateTask(app, taskId, userId, async (tx, task, _list, now) => {
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({ title: title.trim(), ...editStamp(userId, now) })
    if (!updated) throw new MutationRefused('not_found')
    return withOwnerName(tx, updated)
  })
}

export function deleteTask(app: FastifyInstance, userId: number, taskId: number) {
  return mutateTask(app, taskId, userId, async (tx, task) => {
    await tx.orm.public.Tasks.where({ id: task.id }).delete()
    return { id: task.id }
  })
}

const COLUMNS = ['todo', 'progress', 'done', 'none']

// Titles are saved trimmed. A new or changed title needs 3 to 150 characters
// (titleSchema checks the same on the routes); imported ones can be shorter.
export const TITLE_MIN_LENGTH = 3
export const TITLE_MAX_LENGTH = 150

export function isValidTitle(title: string) {
  const trimmed = title.trim()
  return trimmed.length >= TITLE_MIN_LENGTH && trimmed.length <= TITLE_MAX_LENGTH
}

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
    if (details.ownerId === null) owner = { ownerId: null }
    else if (details.ownerId !== undefined && details.ownerId !== task.ownerId) {
      if (!canReadList(list, details.ownerId)) throw new MutationRefused('invalid')
      const user = await tx.orm.public.User.select('id').where({ id: details.ownerId }).first()
      if (!user) throw new MutationRefused('invalid')
      owner = { ownerId: user.id }
    }

    // The dialog always sends the title: unchanged, it is kept as it is (an
    // imported title may be shorter than a new one); changed, it must be valid
    let title: string | undefined
    if (details.title !== undefined && details.title.trim() !== task.title.trim()) {
      if (!isValidTitle(details.title)) throw new MutationRefused('invalid')
      title = details.title.trim()
    }

    const done = details.column === undefined ? task.status : details.column === 'done'
    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({
        ...(title !== undefined ? { title } : {}),
        ...(details.description !== undefined ? { description: details.description } : {}),
        ...(details.column !== undefined ? { column: details.column } : {}),
        ...owner,
        ...(done !== task.status ? statusStamp(done, userId, now) : editStamp(userId, now)),
      })
    if (!updated) throw new MutationRefused('not_found')
    return withOwnerName(tx, updated)
  })
}

export type Permission = 'allowedToRead' | 'allowedToModify'

// The member row once one permission is granted or removed; null: no row, no access.
// The row itself is the right to read; modifying implies reading, so granting it
// creates the row, and removing the right to read removes both.
export function nextMembership(
  current: { canModify: boolean } | null,
  permission: Permission,
  granted: boolean,
): { canModify: boolean } | null {
  if (permission === 'allowedToRead') return granted ? (current ?? { canModify: false }) : null
  if (granted) return { canModify: true }
  return current ? { canModify: false } : null
}

export async function listTasksInOrder(app: FastifyInstance, listId: number) {
  const tasks = await app.prisma.orm.public.Tasks
    .where({ plannerId: listId })
    .orderBy((task) => task.position.asc())
    .all()
  return withOwnerNames(app.prisma, tasks)
}


/**
 * Grants or removes read or modify access to a list. Only its owner may, and the
 * owner's own access cannot change. Runs under the list lock, like every change.
 */
export async function changePermission(
  app: FastifyInstance,
  userId: number,
  listId: number,
  memberId: number,
  permission: Permission,
  granted: boolean,
): Promise<MutationResult<SharedList>> {
  if (permission !== 'allowedToRead' && permission !== 'allowedToModify')
    return { ok: false, reason: 'invalid' }
  if (!Number.isInteger(memberId) || !Number.isInteger(listId) || typeof granted !== 'boolean')
    return { ok: false, reason: 'invalid' }

  let result: MutationResult<SharedList>
  try {
    result = await app.prisma.transaction(async (tx) => {
      const list = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
      if (!list) throw new MutationRefused('not_found')
      if (list.ownerId !== userId) throw new MutationRefused('forbidden')
      if (memberId === list.ownerId) throw new MutationRefused('invalid')
      if (granted && !(await tx.orm.public.User.select('id').where({ id: memberId }).first()))
        throw new MutationRefused('invalid')

      const members = tx.orm.public.ListMember
      const current = await members.where({ listId, userId: memberId }).select('canModify').first()
      const next = nextMembership(current ?? null, permission, granted)
      if (next === null) {
        if (current) await members.where({ listId, userId: memberId }).delete()
      } else if (current) {
        if (current.canModify !== next.canModify)
          await members.where({ listId, userId: memberId }).update(next)
      } else {
        await members.create({ listId, userId: memberId, ...next })
      }

      const now = Temporal.Now.instant()
      const updated = await tx.orm.public.TasksList.where({ id: listId }).update({ modifiedAt: now })
      if (!updated) throw new MutationRefused('not_found')
      return { ok: true as const, value: await toSharedList(tx, updated), listId, modifiedAt: now }
    })
  } catch (error: unknown) {
    if (error instanceof MutationRefused) return { ok: false, reason: error.reason }
    throw error
  }

  notifyListUpdated(app, listId, userId)
  await createNotification(app, {
    recipientId: memberId,
    actorId: userId,
    type: 'LIST_PERMS_UPDATED',
    resourceType: 'list',
    resourceId: listId,
  })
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

  let recipientIds: number[] = []
  const result = await mutateList(app, found.plannerId, userId, async (tx, list, now) => {
    const ids = moves.map((move) => move.id)
    const tasks = await tx.orm.public.Tasks
      .select('id', 'plannerId', 'position', 'column')
      .where((task) => task.id.in(ids))
      .all()
    if (!checkMoves(moves, tasks, list.id)) throw new MutationRefused('invalid')
    if (staleMoves(moves, tasks).length > 0) throw new MutationRefused('conflict')

    const previousPlaces = new Map(tasks.map((task) => [task.id, task]))
    for (const move of moves) {
      const previous = previousPlaces.get(move.id)
      if (previous && (previous.position !== move.position || previous.column !== move.column)) {
        recipientIds = list.allowedToRead
      }
      await tx.orm.public.Tasks
        .where({ id: move.id })
        .update({ position: move.position, column: move.column, ...editStamp(userId, now) })
    }
    return { moved: moves.length }
  })

  if (!result.ok && result.reason === 'conflict')
    return { ...result, tasks: await listTasksInOrder(app, found.plannerId) }
  if (result.ok && recipientIds.length > 0) {
    await createNotifications(app, recipientIds, {
      actorId: userId,
      type: 'TASK_REORDERED',
      resourceType: 'list',
      resourceId: found.plannerId,
    })
  }
  return result
}

/**
 * Plans the task on another day of the Weekly view (null: unscheduled). With
 * `from`, the due date the client saw, refuses with 'conflict' when another
 * user changed it since.

/**
 * Plans the task on another day of the Weekly view (null: unscheduled). With
 * `from`, the due date the client saw, refuses with 'conflict' when another
 * user changed it since.
 */
export async function setTaskDueDate(
  app: FastifyInstance,
  userId: number,
  taskId: number,
  dueDate: Temporal.Instant | null,
  from?: Temporal.Instant | null,
) {
  let recipientIds: number[] = []
  const result = await mutateTask(app, taskId, userId, async (tx, task, list, now) => {
    if (from !== undefined && !sameDueDate(from, task.dueDate)) throw new MutationRefused('conflict')
    if (!sameDueDate(dueDate, task.dueDate)) recipientIds = list.allowedToRead

    const updated = await tx.orm.public.Tasks
      .where({ id: task.id })
      .update({ dueDate, ...editStamp(userId, now) })
    if (!updated) throw new MutationRefused('not_found')
    return withOwnerName(tx, updated)
  })

  if (result.ok && recipientIds.length > 0) {
    await createNotifications(app, recipientIds, {
      actorId: userId,
      type: 'TASK_DUE_DATE_UPDATED',
      resourceType: 'task',
      resourceId: taskId,
    })
  }
  return result
}

export async function renameList(app: FastifyInstance, userId: number, listId: number, title: string) {
  let recipientIds: number[] = []
  const result = await mutateList(app, listId, userId, async (tx, list) => {
    recipientIds = [list.ownerId, ...list.allowedToRead]
    const updated = await tx.orm.public.TasksList.where({ id: list.id }).update({ title: title.trim() })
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
 * Deletes a list; the Tasks_plannerId_fkey foreign key (ON DELETE CASCADE)
 * deletes its tasks with it. Under the list lock, a task being added at the same
 * moment either lands before (and is deleted) or finds the list gone.
 */
export async function removeList(app: FastifyInstance, userId: number, listId: number): Promise<MutationResult<{ id: number }>> {
  let result: MutationResult<{ id: number }>
  try {
    result = await app.prisma.transaction(async (tx) => {
      const locked = await tx.orm.public.TasksList.where({ id: listId }).forNoKeyUpdate().first()
      if (!locked) throw new MutationRefused('not_found')
      if (!canModifyList(await withAccess(tx, locked), userId)) throw new MutationRefused('forbidden')

      const deleted = await tx.orm.public.TasksList.where({ id: listId }).delete()
      if (!deleted) throw new MutationRefused('not_found')
      return { ok: true as const, value: { id: listId }, listId, modifiedAt: Temporal.Now.instant() }
    })
  } catch (error: unknown) {
    if (error instanceof MutationRefused) return { ok: false, reason: error.reason }
    throw error
  }

  notifyListRemoved(app, listId)
  return result
}
