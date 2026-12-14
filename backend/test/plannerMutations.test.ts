import { describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import {
  checkMoves,
  checkTaskDetails,
  editStamp,
  isValidTitle,
  parseDueDate,
  removeList,
  sameDueDate,
  staleMoves,
  statusStamp,
  nextMembership,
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
    expect(
      staleMoves(
        [
          { id: 1, position: 1, column: 'todo', from: { position: 0, column: 'todo' } },
          { id: 2, position: 0, column: 'todo', from: { position: 1, column: 'todo' } },
        ],
        current,
      ),
    ).toEqual([])
  })

  it('finds a task another user moved to another position', () => {
    expect(
      staleMoves(
        [{ id: 1, position: 1, column: 'todo', from: { position: 1, column: 'todo' } }],
        current,
      ),
    ).toEqual([1])
  })

  it('finds a task another user moved to another column', () => {
    expect(
      staleMoves(
        [{ id: 2, position: 0, column: 'done', from: { position: 1, column: 'progress' } }],
        current,
      ),
    ).toEqual([2])
  })

  it('treats no position or column as -1 and "none", as createTask sends them', () => {
    expect(
      staleMoves(
        [{ id: 3, position: 0, column: 'todo', from: { position: -1, column: 'none' } }],
        current,
      ),
    ).toEqual([])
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
function fakeApp(list: { id: number; ownerId: number } | null) {
  const writes: string[] = []
  const sent: unknown[] = []
  const closed: number[] = []
  const tx = {
    orm: {
      public: {
        TasksList: {
          where: () => ({
            forNoKeyUpdate: () => ({ first: async () => list }),
            delete: async () => {
              writes.push('list')
              return list
            },
          }),
        },
        ListMember: {
          where: () => ({
            select: () => ({
              orderBy: () => ({ all: async () => [{ userId: 2, canModify: true }] }),
            }),
          }),
        },
        Tasks: {
          where: (filter: { plannerId: number }) => ({
            deleteAndCount: async () => {
              writes.push(`tasks of ${filter.plannerId}`)
              return 3
            },
          }),
        },
      },
    },
  }
  const app = {
    prisma: { transaction: async (run: (t: typeof tx) => Promise<unknown>) => run(tx) },
    plannerHub: {
      send: (_id: number, event: unknown) => sent.push(event),
      closeRoom: (id: number) => closed.push(id),
    },
  } as unknown as FastifyInstance
  return { app, writes, sent, closed }
}

describe('removeList', () => {
  // User 2 can modify it through its ListMember row (see fakeApp)
  const list = { id: 5, ownerId: 1 }

  it('deletes the list (the foreign key takes its tasks), then tells the viewers', async () => {
    const { app, writes, sent, closed } = fakeApp(list)
    const result = await removeList(app, 2, 5)
    expect(result).toMatchObject({ ok: true, value: { id: 5 } })
    expect(writes).toEqual(['list'])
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

describe('nextMembership', () => {
  it('makes a new reader a member who cannot modify', () => {
    expect(nextMembership(null, 'allowedToRead', true)).toEqual({ canModify: false })
  })

  it('keeps the rights of a member granted read again', () => {
    expect(nextMembership({ canModify: true }, 'allowedToRead', true)).toEqual({ canModify: true })
  })

  it('removes the member, and so both rights, when read is removed', () => {
    expect(nextMembership({ canModify: true }, 'allowedToRead', false)).toBeNull()
    expect(nextMembership(null, 'allowedToRead', false)).toBeNull()
  })

  it('makes a user granted modify a member, since modifying implies reading', () => {
    expect(nextMembership(null, 'allowedToModify', true)).toEqual({ canModify: true })
    expect(nextMembership({ canModify: false }, 'allowedToModify', true)).toEqual({
      canModify: true,
    })
  })

  it('keeps a member who loses modify as a reader', () => {
    expect(nextMembership({ canModify: true }, 'allowedToModify', false)).toEqual({
      canModify: false,
    })
    expect(nextMembership(null, 'allowedToModify', false)).toBeNull()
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

describe('isValidTitle', () => {
  it('counts the letters once the spaces are trimmed', () => {
    expect(isValidTitle('abc')).toBe(true)
    expect(isValidTitle('  abc  ')).toBe(true)
    expect(isValidTitle('a b')).toBe(true)
    expect(isValidTitle('')).toBe(false)
    expect(isValidTitle('   ')).toBe(false)
    expect(isValidTitle(' ab ')).toBe(false)
  })

  it('refuses more than 150 letters', () => {
    expect(isValidTitle('a'.repeat(150))).toBe(true)
    expect(isValidTitle('a'.repeat(151))).toBe(false)
  })
})
