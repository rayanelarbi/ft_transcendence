import type { ChatMessage, ConversationSummary } from '../services/chatApi'

// Messages loaded for one conversation, oldest first
export type MessageThread = {
  items: ChatMessage[]
  hasMore: boolean
}

export type ChatState = {
  conversations: ConversationSummary[] | null
  threads: Record<number, MessageThread>
}

export type ChatAction =
  | { type: 'conversationsLoaded'; conversations: ConversationSummary[] }
  | { type: 'conversationUpserted'; conversation: ConversationSummary }
  | { type: 'conversationRemoved'; conversationId: number }
  | { type: 'conversationRead'; conversationId: number }
  // A member read the conversation up to `lastReadAt` (read receipts). When it
  // is me (from another tab), nothing is unread anymore.
  | {
      type: 'memberRead'
      conversationId: number
      userId: number
      lastReadAt: string
      currentUserId: number
    }
  // Forgets loaded messages (after a reconnection, they may be incomplete).
  // `keep` stays on screen until its fresh page replaces it.
  | { type: 'threadsCleared'; keep?: number | null }
  | {
      type: 'messagesLoaded'
      conversationId: number
      messages: ChatMessage[]
      hasMore: boolean
      // 'older': a page loaded with ?before, which says nothing about newer messages.
      // 'replace': the latest page, dropping what was loaded before (it may have gaps)
      page: 'latest' | 'older' | 'replace'
    }
  | {
      type: 'messageReceived'
      message: ChatMessage
      currentUserId: number
      // The conversation on screen: its new messages are read at once
      activeConversationId: number | null
    }

export const initialChatState: ChatState = {
  conversations: null,
  threads: {},
}

function activityOf(conversation: ConversationSummary) {
  return conversation.lastMessageAt ?? conversation.createdAt
}

// Newest activity first, like the backend. Compared as dates: as text,
// "10:00:00Z" would sort after "10:00:00.5Z"
export function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (first, second) =>
      Date.parse(activityOf(second)) - Date.parse(activityOf(first)) || second.id - first.id,
  )
}

// The member's read time moved forward to `lastReadAt` (never back)
function withMemberRead(conversation: ConversationSummary, userId: number, lastReadAt: string) {
  return {
    ...conversation,
    members: conversation.members.map((member) =>
      member.id === userId &&
      (member.lastReadAt === null || Date.parse(member.lastReadAt) < Date.parse(lastReadAt))
        ? { ...member, lastReadAt }
        : member,
    ),
  }
}

// Union of both lists without duplicates, oldest first
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map<number, ChatMessage>()
  for (const message of current) byId.set(message.id, message)
  for (const message of incoming) byId.set(message.id, message)
  return [...byId.values()].sort((first, second) => first.id - second.id)
}

function withConversation(
  conversations: ConversationSummary[] | null,
  conversation: ConversationSummary,
) {
  const others = (conversations ?? []).filter((item) => item.id !== conversation.id)
  return sortConversations([...others, conversation])
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'conversationsLoaded':
      return { ...state, conversations: sortConversations(action.conversations) }

    case 'conversationUpserted':
      return { ...state, conversations: withConversation(state.conversations, action.conversation) }

    case 'conversationRemoved': {
      const threads = { ...state.threads }
      delete threads[action.conversationId]
      return {
        conversations:
          state.conversations?.filter((item) => item.id !== action.conversationId) ?? null,
        threads,
      }
    }

    case 'conversationRead':
      return {
        ...state,
        conversations:
          state.conversations?.map((item) =>
            item.id === action.conversationId ? { ...item, unreadCount: 0 } : item,
          ) ?? null,
      }

    case 'memberRead':
      return {
        ...state,
        conversations:
          state.conversations?.map((item) => {
            if (item.id !== action.conversationId) return item
            const updated = withMemberRead(item, action.userId, action.lastReadAt)
            return action.userId === action.currentUserId ? { ...updated, unreadCount: 0 } : updated
          }) ?? null,
      }

    case 'threadsCleared': {
      const kept = action.keep != null ? state.threads[action.keep] : undefined
      return { ...state, threads: kept && action.keep != null ? { [action.keep]: kept } : {} }
    }

    case 'messagesLoaded': {
      if (action.page === 'replace') {
        return {
          ...state,
          threads: {
            ...state.threads,
            [action.conversationId]: {
              items: mergeMessages([], action.messages),
              hasMore: action.hasMore,
            },
          },
        }
      }

      const current = state.threads[action.conversationId]
      const items = mergeMessages(current?.items ?? [], action.messages)
      // Only a page of older messages tells whether even older ones exist; a fresh
      // latest page keeps what was already known about older pages
      const hasMore =
        action.page === 'older' || !current ? action.hasMore : current.hasMore || action.hasMore

      return {
        ...state,
        threads: { ...state.threads, [action.conversationId]: { items, hasMore } },
      }
    }

    case 'messageReceived': {
      const { message } = action
      const thread = state.threads[message.conversationId]
      const threads = thread
        ? {
            ...state.threads,
            [message.conversationId]: { ...thread, items: mergeMessages(thread.items, [message]) },
          }
        : state.threads

      const conversation = state.conversations?.find((item) => item.id === message.conversationId)
      if (!conversation) return { ...state, threads }

      const alreadyKnown =
        thread?.items.some((item) => item.id === message.id) ||
        conversation.lastMessage?.id === message.id
      const isNewer = !conversation.lastMessage || conversation.lastMessage.id < message.id
      const countsAsUnread =
        !alreadyKnown &&
        message.senderId !== action.currentUserId &&
        message.conversationId !== action.activeConversationId

      // Sending a message reads the conversation (the backend does the same)
      const updated: ConversationSummary = {
        ...withMemberRead(conversation, message.senderId, message.createdAt),
        lastMessage: isNewer ? message : conversation.lastMessage,
        lastMessageAt: isNewer ? message.createdAt : conversation.lastMessageAt,
        unreadCount: conversation.unreadCount + (countsAsUnread ? 1 : 0),
      }

      return { conversations: withConversation(state.conversations, updated), threads }
    }
  }
}

//////// Display helpers ////////

// A group's name, else the other members' names
export function conversationTitle(conversation: ConversationSummary, currentUserId: number) {
  if (conversation.name) return conversation.name

  const others = conversation.members.filter((member) => member.id !== currentUserId)
  return others.map((member) => member.username).join(', ')
}

// The other user of a direct message
export function conversationPartner(conversation: ConversationSummary, currentUserId: number) {
  if (conversation.isGroup) return null
  return conversation.members.find((member) => member.id !== currentUserId) ?? null
}

// The other members who read `message` (read receipts)
export function readersOf(
  conversation: ConversationSummary,
  message: ChatMessage,
  currentUserId: number,
) {
  const sentAt = Date.parse(message.createdAt)

  return conversation.members.filter(
    (member) =>
      member.id !== currentUserId &&
      member.id !== message.senderId &&
      member.lastReadAt !== null &&
      Date.parse(member.lastReadAt) >= sentAt,
  )
}

// The name shown for a message's sender: their current name while they are a
// member, else the name the message came with (they left the group)
export function senderNameOf(conversation: ConversationSummary, message: ChatMessage) {
  return (
    conversation.members.find((member) => member.id === message.senderId)?.username ??
    message.senderName
  )
}

export function totalUnread(conversations: ConversationSummary[] | null) {
  return (conversations ?? []).reduce((total, item) => total + item.unreadCount, 0)
}

const GROUPING_WINDOW_MS = 5 * 60 * 1000

// Whether `message` starts a new block (sender name and time shown) after `previous`
export function startsMessageBlock(previous: ChatMessage | undefined, message: ChatMessage) {
  if (!previous || previous.senderId !== message.senderId) return true

  const gap = Date.parse(message.createdAt) - Date.parse(previous.createdAt)
  return gap > GROUPING_WINDOW_MS || !isSameDay(previous.createdAt, message.createdAt)
}

export function isSameDay(first: string, second: string) {
  return new Date(first).toDateString() === new Date(second).toDateString()
}
