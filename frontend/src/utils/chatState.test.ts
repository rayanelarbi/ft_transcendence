import { describe, expect, it } from 'vitest'
import type { ChatMessage, ConversationSummary } from '../services/chatApi'
import {
  chatReducer,
  conversationPartner,
  conversationTitle,
  initialChatState,
  mergeMessages,
  sortConversations,
  startsMessageBlock,
  totalUnread,
  type ChatState,
} from './chatState'

const ME = 1

function member(id: number, username: string) {
  return { id, username, login42: null, avatar: '', isOnline: false, role: 'MEMBER' as const }
}

function conversation(overrides: Partial<ConversationSummary> & { id: number }): ConversationSummary {
  return {
    isGroup: false,
    name: null,
    createdAt: '2026-12-01T10:00:00Z',
    lastMessageAt: null,
    members: [member(ME, 'me'), member(2, 'bob')],
    lastMessage: null,
    unreadCount: 0,
    isBlocked: false,
    ...overrides,
  }
}

function message(id: number, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id,
    conversationId: 10,
    senderId: 2,
    content: `message ${id}`,
    createdAt: `2026-12-02T10:0${id % 10}:00Z`,
    ...overrides,
  }
}

function stateWith(conversations: ConversationSummary[], threads: ChatState['threads'] = {}): ChatState {
  return { conversations, threads }
}

describe('sortConversations', () => {
  it('puts the latest activity first, creation counting when there is no message', () => {
    const sorted = sortConversations([
      conversation({ id: 1, lastMessageAt: '2026-12-01T11:00:00Z' }),
      conversation({ id: 2, lastMessageAt: '2026-12-02T08:00:00Z' }),
      conversation({ id: 3, createdAt: '2026-12-01T12:00:00Z' }),
    ])
    expect(sorted.map((item) => item.id)).toEqual([2, 3, 1])
  })
})

describe('mergeMessages', () => {
  it('removes duplicates and keeps the oldest first', () => {
    const merged = mergeMessages([message(1), message(3)], [message(3), message(2)])
    expect(merged.map((item) => item.id)).toEqual([1, 2, 3])
  })
})

describe('chatReducer', () => {
  it('loads and sorts conversations', () => {
    const state = chatReducer(initialChatState, {
      type: 'conversationsLoaded',
      conversations: [conversation({ id: 1 }), conversation({ id: 2 })],
    })
    expect(state.conversations?.map((item) => item.id)).toEqual([2, 1])
  })

  it('replaces an upserted conversation', () => {
    const state = chatReducer(stateWith([conversation({ id: 1, name: 'old' })]), {
      type: 'conversationUpserted',
      conversation: conversation({ id: 1, name: 'new' }),
    })
    expect(state.conversations).toHaveLength(1)
    expect(state.conversations?.[0].name).toBe('new')
  })

  it('removes a conversation and its messages', () => {
    const state = chatReducer(
      stateWith([conversation({ id: 10 })], { 10: { items: [message(1)], hasMore: false } }),
      { type: 'conversationRemoved', conversationId: 10 },
    )
    expect(state.conversations).toEqual([])
    expect(state.threads[10]).toBeUndefined()
  })

  it('clears the unread count when read', () => {
    const state = chatReducer(stateWith([conversation({ id: 10, unreadCount: 4 })]), {
      type: 'conversationRead',
      conversationId: 10,
    })
    expect(state.conversations?.[0].unreadCount).toBe(0)
  })

  it('prepends an older page', () => {
    let state = chatReducer(initialChatState, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(3), message(4)], hasMore: true, page: 'latest',
    })
    state = chatReducer(state, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(1), message(2)], hasMore: false, page: 'older',
    })
    expect(state.threads[10].items.map((item) => item.id)).toEqual([1, 2, 3, 4])
    expect(state.threads[10].hasMore).toBe(false)
  })

  it('keeps older pages when the latest page is loaded again', () => {
    let state = chatReducer(initialChatState, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(1), message(2)], hasMore: true, page: 'latest',
    })
    state = chatReducer(state, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(2), message(3)], hasMore: false, page: 'latest',
    })
    expect(state.threads[10].items.map((item) => item.id)).toEqual([1, 2, 3])
    expect(state.threads[10].hasMore).toBe(true)
  })

  it('replaces a thread with a fresh latest page', () => {
    let state = chatReducer(initialChatState, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(1), message(2)], hasMore: false, page: 'latest',
    })
    state = chatReducer(state, {
      type: 'messagesLoaded', conversationId: 10, messages: [message(8), message(9)], hasMore: true, page: 'replace',
    })
    expect(state.threads[10]).toEqual({ items: [message(8), message(9)], hasMore: true })
  })

  it('clears every thread', () => {
    const state = chatReducer(
      stateWith([conversation({ id: 10 })], { 10: { items: [message(1)], hasMore: false } }),
      { type: 'threadsCleared' },
    )
    expect(state.threads).toEqual({})
    expect(state.conversations).toHaveLength(1)
  })

  it('keeps the thread on screen when clearing the others', () => {
    const onScreen = { items: [message(1)], hasMore: false }
    const state = chatReducer(
      stateWith([conversation({ id: 10 }), conversation({ id: 20 })], {
        10: onScreen,
        20: { items: [message(2, { conversationId: 20 })], hasMore: false },
      }),
      { type: 'threadsCleared', keep: 10 },
    )
    expect(state.threads).toEqual({ 10: onScreen })
  })

  it('clears every thread when the kept one was never loaded', () => {
    const state = chatReducer(
      stateWith([conversation({ id: 10 })], { 10: { items: [message(1)], hasMore: false } }),
      { type: 'threadsCleared', keep: 99 },
    )
    expect(state.threads).toEqual({})
  })

  describe('messageReceived', () => {
    const base = stateWith(
      [conversation({ id: 10, unreadCount: 1 }), conversation({ id: 20, lastMessageAt: '2026-12-02T09:00:00Z' })],
      { 10: { items: [message(1)], hasMore: false } },
    )

    it('adds the message, moves the conversation up and counts it unread', () => {
      const state = chatReducer(base, {
        type: 'messageReceived', message: message(2), currentUserId: ME, activeConversationId: null,
      })
      expect(state.threads[10].items.map((item) => item.id)).toEqual([1, 2])
      expect(state.conversations?.[0]).toMatchObject({ id: 10, unreadCount: 2, lastMessage: message(2) })
    })

    it('does not count the open conversation as unread', () => {
      const state = chatReducer(base, {
        type: 'messageReceived', message: message(2), currentUserId: ME, activeConversationId: 10,
      })
      expect(state.conversations?.find((item) => item.id === 10)?.unreadCount).toBe(1)
    })

    it('does not count my own messages as unread', () => {
      const state = chatReducer(base, {
        type: 'messageReceived', message: message(2, { senderId: ME }), currentUserId: ME, activeConversationId: null,
      })
      expect(state.conversations?.find((item) => item.id === 10)?.unreadCount).toBe(1)
    })

    it('ignores a message it already has', () => {
      const once = chatReducer(base, {
        type: 'messageReceived', message: message(2), currentUserId: ME, activeConversationId: null,
      })
      const twice = chatReducer(once, {
        type: 'messageReceived', message: message(2), currentUserId: ME, activeConversationId: null,
      })
      expect(twice.threads[10].items).toHaveLength(2)
      expect(twice.conversations?.find((item) => item.id === 10)?.unreadCount).toBe(2)
    })

    it('keeps the thread untouched when it was never loaded', () => {
      const state = chatReducer(base, {
        type: 'messageReceived', message: message(5, { conversationId: 20 }), currentUserId: ME, activeConversationId: null,
      })
      expect(state.threads[20]).toBeUndefined()
      expect(state.conversations?.find((item) => item.id === 20)?.lastMessage?.id).toBe(5)
    })
  })
})

describe('display helpers', () => {
  const group = conversation({
    id: 1,
    isGroup: true,
    members: [member(ME, 'me'), member(2, 'bob'), member(3, 'carol')],
  })

  it('names a group after its other members when it has no name', () => {
    expect(conversationTitle(group, ME)).toBe('bob, carol')
    expect(conversationTitle({ ...group, name: 'Study' }, ME)).toBe('Study')
  })

  it('names a direct message after the other user', () => {
    expect(conversationTitle(conversation({ id: 2 }), ME)).toBe('bob')
    expect(conversationPartner(conversation({ id: 2 }), ME)?.id).toBe(2)
    expect(conversationPartner(group, ME)).toBeNull()
  })

  it('adds up unread messages', () => {
    expect(totalUnread([conversation({ id: 1, unreadCount: 2 }), conversation({ id: 2, unreadCount: 3 })])).toBe(5)
    expect(totalUnread(null)).toBe(0)
  })

  it('starts a new block on another sender, a long pause or another day', () => {
    const first = message(1, { createdAt: '2026-12-02T10:00:00Z' })
    expect(startsMessageBlock(undefined, first)).toBe(true)
    expect(startsMessageBlock(first, message(2, { createdAt: '2026-12-02T10:02:00Z' }))).toBe(false)
    expect(startsMessageBlock(first, message(2, { senderId: 3, createdAt: '2026-12-02T10:02:00Z' }))).toBe(true)
    expect(startsMessageBlock(first, message(2, { createdAt: '2026-12-02T10:30:00Z' }))).toBe(true)
  })
})
