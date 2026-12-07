import { describe, expect, it } from 'vitest'
import { movesWithOrigin } from './plannerMoves'

describe('movesWithOrigin', () => {
  const before = [
    { id: 1, position: 0, column: 'todo' },
    { id: 2, position: 1, column: 'todo' },
  ]

  it('sends each task with the place it had before the move', () => {
    const updated = [
      { id: 2, position: 0, column: 'todo' },
      { id: 1, position: 1, column: 'done' },
    ]
    expect(movesWithOrigin(updated, before)).toEqual([
      { id: 2, position: 0, column: 'todo', from: { position: 1, column: 'todo' } },
      { id: 1, position: 1, column: 'done', from: { position: 0, column: 'todo' } },
    ])
  })

  it('sends no origin for a task the page did not have before', () => {
    expect(movesWithOrigin([{ id: 3, position: 0, column: null }], before)).toEqual([
      { id: 3, position: 0, column: null, from: undefined },
    ])
  })
})
