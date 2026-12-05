import { describe, expect, it } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import {
  checkMoves,
  editStamp,
  parseDueDate,
  sameDueDate,
  staleMoves,
  statusStamp,
  withoutTaskId,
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
