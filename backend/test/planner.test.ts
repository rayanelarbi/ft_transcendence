import { describe, expect, it } from 'vitest'
import { accessOf, canModifyList, canReadList, withOwnerNames } from '../src/service/planner.ts'

describe('accessOf', () => {
  it('puts the owner first, then the members', () => {
    expect(
      accessOf(7, [
        { userId: 12, canModify: true },
        { userId: 30, canModify: false },
      ]),
    ).toEqual({
      allowedToRead: [7, 12, 30],
      allowedToModify: [7, 12],
    })
  })

  it('gives a list with no members to its owner only', () => {
    expect(accessOf(7, [])).toEqual({ allowedToRead: [7], allowedToModify: [7] })
  })

  it('never lists the owner twice', () => {
    expect(accessOf(7, [{ userId: 7, canModify: false }])).toEqual({
      allowedToRead: [7],
      allowedToModify: [7],
    })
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

describe('withOwnerNames', () => {
  // A User table holding ann (1) and bob (2); records the ids each query asks for
  function fakeDb() {
    const asked: number[][] = []
    const users = [
      { id: 1, username: 'ann' },
      { id: 2, username: 'bob' },
    ]
    const User = {
      select: () => ({
        where: (filter: (user: { id: { in: (ids: number[]) => number[] } }) => number[]) => {
          const ids = filter({ id: { in: (ids) => ids } })
          asked.push(ids)
          return { all: async () => users.filter((user) => ids.includes(user.id)) }
        },
      }),
    }
    return { asked, db: { orm: { public: { User } } } as never }
  }

  it('adds the assignee username, null for nobody or a deleted account', async () => {
    const { db } = fakeDb()
    const tasks = [
      { id: 10, ownerId: 1 },
      { id: 11, ownerId: null },
      { id: 12, ownerId: 99 },
    ] as never[]
    const named = await withOwnerNames(db, tasks)
    expect(named.map((task: { owner: string | null }) => task.owner)).toEqual(['ann', null, null])
  })

  it('asks for each user once, and not at all without assignees', async () => {
    const { db, asked } = fakeDb()
    await withOwnerNames(db, [
      { id: 10, ownerId: 2 },
      { id: 11, ownerId: 2 },
    ] as never[])
    await withOwnerNames(db, [{ id: 12, ownerId: null }] as never[])
    expect(asked).toEqual([[2]])
  })
})
