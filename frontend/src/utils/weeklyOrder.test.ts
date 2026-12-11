import { describe, expect, it } from 'vitest'
import { byPosition, dropOnTask } from './weeklyOrder'

const task = (id: number, position: number) => ({ id, position })
const ids = (tasks: { id: number }[]) => tasks.map((t) => t.id)

describe('dropOnTask', () => {
  const day = [task(1, 0), task(2, 1), task(3, 2)]

  it('moves a task down after the target, within a day', () => {
    expect(ids(dropOnTask(day, day[0], 3))).toEqual([2, 3, 1])
  })

  it('moves a task up before the target, within a day', () => {
    expect(ids(dropOnTask(day, day[2], 1))).toEqual([3, 1, 2])
  })

  it('inserts a task from another day before the target', () => {
    expect(ids(dropOnTask(day, task(9, 0), 2))).toEqual([1, 9, 2, 3])
  })

  it('numbers the positions of the whole day from 0', () => {
    const result = dropOnTask(day, task(9, 7), 1)
    expect(result.map((t) => t.position)).toEqual([0, 1, 2, 3])
  })

  it('uses the saved order, not the order it was given', () => {
    const shuffled = [task(3, 2), task(1, 0), task(2, 1)]
    expect(ids(dropOnTask(shuffled, task(9, 0), 3))).toEqual([1, 2, 9, 3])
  })

  it('appends when the target is not in the day', () => {
    expect(ids(dropOnTask(day, task(9, 0), 42))).toEqual([1, 2, 3, 9])
  })
})

describe('byPosition', () => {
  it('sorts by position, then by id', () => {
    const sorted = [task(5, 1), task(2, 0), task(4, 1)].sort(byPosition)
    expect(ids(sorted)).toEqual([2, 4, 5])
  })
})
