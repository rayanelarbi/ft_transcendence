import { describe, expect, it } from 'vitest'
import { canModifyList, canReadList } from '../src/service/planner.ts'

describe('canModifyList', () => {
  const list = {
    ownerId: 7,
    allowedToModify: [7, 12],
  }

  it('allows the list owner', () => {
    expect(canModifyList(list, 7)).toBe(true)
  })

  it('allows a user explicitly granted write access', () => {
    expect(canModifyList(list, 12)).toBe(true)
  })

  it('rejects another authenticated user', () => {
    expect(canModifyList(list, 42)).toBe(false)
  })
})

describe('canReadList', () => {
  const list = {
    ownerId: 7,
    allowedToRead: [7, 30],
    allowedToModify: [7, 12],
  }

  it('allows the owner, readers and writers', () => {
    expect(canReadList(list, 7)).toBe(true)
    expect(canReadList(list, 30)).toBe(true)
    expect(canReadList(list, 12)).toBe(true)
  })

  it('rejects another authenticated user', () => {
    expect(canReadList(list, 42)).toBe(false)
  })
})
