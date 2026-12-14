import { describe, expect, it } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import {
  compareConversations,
  createMemberKey,
  findBlockConflicts,
  isDmBlocked,
  newMemberIds,
  pickNextOwner,
  planConversation,
  toChatMessage,
} from '../src/service/chat.ts'
import { messageNotificationRecipientIds } from '../src/service/chatNotify.ts'

const at = (iso: string) => Temporal.Instant.from(iso)

describe('createMemberKey', () => {
  it('joins the conversation and the user', () => {
    expect(createMemberKey(12, 3)).toBe('12:3')
  })

  it('keeps the order: conversation first', () => {
    expect(createMemberKey(3, 12)).not.toBe(createMemberKey(12, 3))
  })
})

describe('planConversation', () => {
  it('opens a direct message with one user and no name', () => {
    expect(planConversation(1, [2])).toEqual({ kind: 'dm', otherUserId: 2 })
  })

  it('creates a group with several users', () => {
    expect(planConversation(1, [2, 3])).toEqual({ kind: 'group', memberIds: [2, 3] })
  })

  it('creates a group with one user when a name is given', () => {
    expect(planConversation(1, [2], 'Study')).toEqual({ kind: 'group', memberIds: [2] })
  })

  it('removes duplicate ids', () => {
    expect(planConversation(1, [2, 2])).toEqual({ kind: 'dm', otherUserId: 2 })
  })

  it('refuses the current user among the members', () => {
    expect(planConversation(1, [1])).toEqual({ kind: 'invalid', reason: 'self' })
    expect(planConversation(1, [2, 1])).toEqual({ kind: 'invalid', reason: 'self' })
  })

  it('refuses an empty list', () => {
    expect(planConversation(1, [])).toEqual({ kind: 'invalid', reason: 'empty' })
  })
})

describe('pickNextOwner', () => {
  it('picks the member who joined first', () => {
    const members = [
      { id: 5, joinedAt: at('2026-12-02T10:00:00Z') },
      { id: 9, joinedAt: at('2026-12-01T10:00:00Z') },
      { id: 7, joinedAt: at('2026-12-03T10:00:00Z') },
    ]
    expect(pickNextOwner(members)?.id).toBe(9)
  })

  it('breaks ties on the lowest id', () => {
    const members = [
      { id: 8, joinedAt: at('2026-12-01T10:00:00Z') },
      { id: 4, joinedAt: at('2026-12-01T10:00:00Z') },
    ]
    expect(pickNextOwner(members)?.id).toBe(4)
  })

  it('returns null when nobody is left', () => {
    expect(pickNextOwner([])).toBeNull()
  })
})

describe('newMemberIds', () => {
  it('keeps only users who are not members, each once', () => {
    expect(newMemberIds(new Set([1, 2]), [2, 3, 3, 4])).toEqual([3, 4])
  })

  it('returns nothing when everyone is already a member', () => {
    expect(newMemberIds(new Set([1, 2]), [1, 2])).toEqual([])
  })
})

describe('isDmBlocked', () => {
  const none = new Set<number>()

  it('is blocked when the viewer blocked the other user', () => {
    expect(isDmBlocked(false, [1, 2], 1, new Set([2]), none)).toBe(true)
  })

  it('is blocked when the other user blocked the viewer', () => {
    expect(isDmBlocked(false, [1, 2], 1, none, new Set([2]))).toBe(true)
  })

  it('is open without a block between the two', () => {
    expect(isDmBlocked(false, [1, 2], 1, new Set([3]), new Set([4]))).toBe(false)
  })

  it('is never blocked for a group', () => {
    expect(isDmBlocked(true, [1, 2, 3], 1, new Set([2]), new Set([3]))).toBe(false)
  })
})

describe('findBlockConflicts', () => {
  it('finds users blocked in either direction', () => {
    expect(findBlockConflicts([2, 3, 4], new Set([2]), new Set([4]))).toEqual([2, 4])
  })

  it('returns nothing without blocks', () => {
    expect(findBlockConflicts([2, 3], new Set(), new Set())).toEqual([])
  })
})

describe('compareConversations', () => {
  it('puts the most recent activity first', () => {
    const list = [
      { id: 1, createdAt: '2026-12-01T10:00:00Z', lastMessageAt: '2026-12-01T11:00:00Z' },
      { id: 2, createdAt: '2026-12-01T09:00:00Z', lastMessageAt: '2026-12-02T08:00:00Z' },
      // No message yet: its creation counts as activity
      { id: 3, createdAt: '2026-12-01T12:00:00Z', lastMessageAt: null },
    ]
    expect(list.sort(compareConversations).map((item) => item.id)).toEqual([2, 3, 1])
  })

  it('breaks ties on the newest id', () => {
    const list = [
      { id: 1, createdAt: '2026-12-01T10:00:00Z', lastMessageAt: null },
      { id: 2, createdAt: '2026-12-01T10:00:00Z', lastMessageAt: null },
    ]
    expect(list.sort(compareConversations).map((item) => item.id)).toEqual([2, 1])
  })

  it('compares dates, not text, when fractions of a second differ', () => {
    const list = [
      { id: 1, createdAt: '2026-12-01T10:00:00Z', lastMessageAt: null },
      { id: 2, createdAt: '2026-12-01T10:00:00.5Z', lastMessageAt: null },
    ]
    expect(list.sort(compareConversations).map((item) => item.id)).toEqual([2, 1])
  })
})

describe('toChatMessage', () => {
  it('sends the date as an ISO string', () => {
    expect(
      toChatMessage({
        id: 1,
        conversationId: 2,
        senderId: 3,
        content: 'hello',
        createdAt: at('2026-12-02T10:00:00Z'),
        sender: { username: 'bob' },
      }),
    ).toEqual({
      id: 1,
      conversationId: 2,
      senderId: 3,
      senderName: 'bob',
      content: 'hello',
      createdAt: '2026-12-02T10:00:00Z',
    })
  })
})

describe('messageNotificationRecipientIds', () => {
  it('notifies every conversation member except the sender', () => {
    expect(messageNotificationRecipientIds([2, 4, 7], 4)).toEqual([2, 7])
  })

  it('returns an empty list when the sender is alone', () => {
    expect(messageNotificationRecipientIds([4], 4)).toEqual([])
  })
})
