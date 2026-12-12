import { describe, expect, it } from 'vitest'
import { accessOf, canModifyList, canReadList } from '../src/service/planner.ts'

describe('accessOf', () => {
  it('puts the owner first, then the members', () => {
    expect(accessOf(7, [{ userId: 12, canModify: true }, { userId: 30, canModify: false }])).toEqual({
      allowedToRead: [7, 12, 30],
      allowedToModify: [7, 12],
    })
  })

  it('gives a list with no members to its owner only', () => {
    expect(accessOf(7, [])).toEqual({ allowedToRead: [7], allowedToModify: [7] })
  })

  it('never lists the owner twice', () => {
    expect(accessOf(7, [{ userId: 7, canModify: false }])).toEqual({ allowedToRead: [7], allowedToModify: [7] })
  })
})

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
