import { describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import {
  checkMoves,
  checkTaskDetails,
  editStamp,
  parseDueDate,
  removeList,
  sameDueDate,
  staleMoves,
  statusStamp,
  withoutTaskId,
  withPermission,
  withTaskId,
} from '../src/service/plannerMutations.ts'

const now = Temporal.Instant.from('2026-12-04T10:00:00Z')

describe('editStamp', () => {
  it('saves who changed the task and when', () => {
    expect(editStamp(7, now)).toEqual({ modifiedAt: now, modifiedBy: 7 })
  })
})

describe('statusStamp', () => {
  it('dates a completed task and saves who completed it', () => {
    expect(statusStamp(true, 7, now)).toEqual({
      status: true,
      completedAt: now,
      completedBy: 7,
      modifiedAt: now,
      modifiedBy: 7,
    })
  })

  it('clears the completion of a reopened task, but still dates the change', () => {
    expect(statusStamp(false, 7, now)).toEqual({
      status: false,
      completedAt: null,
      completedBy: null,
      modifiedAt: now,
      modifiedBy: 7,
    })
  })
})

describe('withTaskId', () => {
  it('appends the task', () => {
    expect(withTaskId([1, 2], 3)).toEqual([1, 2, 3])
  })

  it('starts a list that has no tasks yet', () => {
    expect(withTaskId(null, 3)).toEqual([3])
  })

  it('does not add the same task twice', () => {
    expect(withTaskId([1, 3], 3)).toEqual([1, 3])
  })
})

describe('withoutTaskId', () => {
  it('removes the task', () => {
    expect(withoutTaskId([1, 2, 3], 2)).toEqual([1, 3])
  })

  it('handles a list with no tasks', () => {
    expect(withoutTaskId(null, 2)).toEqual([])
  })
})

describe('checkMoves', () => {
  const tasks = [
    { id: 1, plannerId: 10 },
    { id: 2, plannerId: 10 },
    { id: 3, plannerId: 20 },
  ]
  const move = (id: number) => ({ id, position: 0, column: 'todo' })

  it('accepts tasks that are all in the list', () => {
    expect(checkMoves([move(1), move(2)], tasks, 10)).toBe(true)
  })

  it('refuses a task of another list', () => {
    expect(checkMoves([move(1), move(3)], tasks, 10)).toBe(false)
  })

  it('refuses a task that does not exist', () => {
    expect(checkMoves([move(1), move(99)], tasks, 10)).toBe(false)
  })

  it('refuses the same task twice', () => {
    expect(checkMoves([move(1), move(1)], tasks, 10)).toBe(false)
  })

  it('refuses an empty move', () => {
    expect(checkMoves([], tasks, 10)).toBe(false)
  })
})

describe('staleMoves', () => {
  const current = [
    { id: 1, position: 0, column: 'todo' },
    { id: 2, position: 1, column: 'todo' },
    { id: 3, position: null, column: null },
  ]

  it('accepts moves from where the tasks still are', () => {
    expect(staleMoves([
      { id: 1, position: 1, column: 'todo', from: { position: 0, column: 'todo' } },
      { id: 2, position: 0, column: 'todo', from: { position: 1, column: 'todo' } },
    ], current)).toEqual([])
  })

  it('finds a task another user moved to another position', () => {
    expect(staleMoves([
      { id: 1, position: 1, column: 'todo', from: { position: 1, column: 'todo' } },
    ], current)).toEqual([1])
  })

  it('finds a task another user moved to another column', () => {
    expect(staleMoves([
      { id: 2, position: 0, column: 'done', from: { position: 1, column: 'progress' } },
    ], current)).toEqual([2])
  })

  it('treats no position or column as -1 and "none", as createTask sends them', () => {
    expect(staleMoves([
      { id: 3, position: 0, column: 'todo', from: { position: -1, column: 'none' } },
    ], current)).toEqual([])
  })

  it('does not check moves without an origin', () => {
    expect(staleMoves([{ id: 1, position: 5, column: 'done' }], current)).toEqual([])
  })
})

describe('parseDueDate', () => {
  it('reads an ISO instant', () => {
    expect(parseDueDate('2026-12-04T12:00:00.000Z')?.toString()).toBe('2026-12-04T12:00:00Z')
  })

  it('reads null as no due date', () => {
    expect(parseDueDate(null)).toBeNull()
  })

  it('refuses anything else', () => {
    expect(parseDueDate('tomorrow')).toBeUndefined()
    expect(parseDueDate('2026-12-04')).toBeUndefined()
    expect(parseDueDate(12)).toBeUndefined()
    expect(parseDueDate(undefined)).toBeUndefined()
  })
})

describe('sameDueDate', () => {
  const noon = Temporal.Instant.from('2026-12-04T12:00:00Z')

  it('compares the instants, not their writing', () => {
    expect(sameDueDate(noon, Temporal.Instant.from('2026-12-04T13:00:00+01:00'))).toBe(true)
    expect(sameDueDate(noon, Temporal.Instant.from('2026-12-05T12:00:00Z'))).toBe(false)
  })

  it('handles no due date', () => {
    expect(sameDueDate(null, null)).toBe(true)
    expect(sameDueDate(noon, null)).toBe(false)
    expect(sameDueDate(null, noon)).toBe(false)
  })
})

// A transaction that records what it would write; it commits only when the callback returns
function fakeApp(list: { id: number; ownerId: number; allowedToModify: number[] } | null) {
  const writes: string[] = []
  const sent: unknown[] = []
  const closed: number[] = []
  const tx = {
    orm: {
      public: {
        TasksList: {
          where: () => ({
            forNoKeyUpdate: () => ({ first: async () => list }),
            delete: async () => { writes.push('list'); return list },
          }),
        },
        Tasks: {
          where: (filter: { plannerId: number }) => ({
            deleteAndCount: async () => { writes.push(`tasks of ${filter.plannerId}`); return 3 },
          }),
        },
      },
    },
  }
  const app = {
    prisma: { transaction: async (run: (t: typeof tx) => Promise<unknown>) => run(tx) },
    plannerHub: { send: (_id: number, event: unknown) => sent.push(event), closeRoom: (id: number) => closed.push(id) },
  } as unknown as FastifyInstance
  return { app, writes, sent, closed }
}

describe('removeList', () => {
  const list = { id: 5, ownerId: 1, allowedToModify: [1, 2] }

  it("deletes the list's tasks with it, then tells the viewers", async () => {
    const { app, writes, sent, closed } = fakeApp(list)
    const result = await removeList(app, 2, 5)
    expect(result).toMatchObject({ ok: true, value: { id: 5, tasks: 3 } })
    expect(writes).toEqual(['tasks of 5', 'list'])
    expect(sent).toEqual([{ type: 'list:removed', listId: 5 }])
    expect(closed).toEqual([5])
  })

  it('refuses a user who may not modify the list, and deletes nothing', async () => {
    const { app, writes, sent } = fakeApp(list)
    expect(await removeList(app, 9, 5)).toEqual({ ok: false, reason: 'forbidden' })
    expect(writes).toEqual([])
    expect(sent).toEqual([])
  })

  it('answers not_found for a list that is gone', async () => {
    const { app, writes } = fakeApp(null)
    expect(await removeList(app, 1, 5)).toEqual({ ok: false, reason: 'not_found' })
    expect(writes).toEqual([])
  })
})

describe('withPermission', () => {
  const list = { allowedToRead: [1, 2], allowedToModify: [1] }

  it('adds the user once', () => {
    expect(withPermission(list, 'allowedToModify', 2, true)).toEqual({ allowedToModify: [1, 2] })
    expect(withPermission(list, 'allowedToRead', 2, true)).toEqual({ allowedToRead: [1, 2] })
  })

  it('removes the user and only touches that permission', () => {
    expect(withPermission(list, 'allowedToRead', 2, false)).toEqual({ allowedToRead: [1] })
  })
})

describe('checkTaskDetails', () => {
  it('accepts a partial update and unassigning', () => {
    expect(checkTaskDetails({})).toBe(true)
    expect(checkTaskDetails({ column: 'done', ownerId: null, description: null })).toBe(true)
  })

  it('refuses an empty title, an unknown column or a bad owner id', () => {
    expect(checkTaskDetails({ title: '  ' })).toBe(false)
    expect(checkTaskDetails({ column: 'archived' })).toBe(false)
    expect(checkTaskDetails({ ownerId: 1.5 })).toBe(false)
  })
})
