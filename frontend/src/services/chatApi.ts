import type { FriendSearchUser } from './friendApi'
import { apiRequest } from './http'

// Mirrors backend/src/schema/chat.ts
export const MESSAGE_MAX_LENGTH = 2000
export const CONVERSATION_NAME_MAX_LENGTH = 50
export const GROUP_MAX_INVITES = 49

export type ChatUser = FriendSearchUser

export type ConversationRole = 'OWNER' | 'ADMIN' | 'MEMBER'

export type ConversationMember = ChatUser & {
  role: ConversationRole
  // When the member last read the conversation, for read receipts
  lastReadAt: string | null
}

export type ChatMessage = {
  id: number
  conversationId: number
  senderId: number
  // Also known once the sender left the group
  senderName: string
  content: string
  createdAt: string
}

export type ConversationSummary = {
  id: number
  isGroup: boolean
  name: string | null
  createdAt: string
  lastMessageAt: string | null
  members: ConversationMember[]
  lastMessage: ChatMessage | null
  unreadCount: number
  // A direct message where one of the two users blocked the other: nobody can send
  isBlocked: boolean
}

export type MessagePage = {
  messages: ChatMessage[]
  hasMore: boolean
}

type ConversationResponse = { conversation: ConversationSummary }

export async function listConversations(signal?: AbortSignal) {
  const data = await apiRequest<{ conversations: ConversationSummary[] }>(
    '/chat/conversations',
    { signal },
  )
  return data.conversations
}

export async function getConversation(conversationId: number, signal?: AbortSignal) {
  const data = await apiRequest<ConversationResponse>(
    `/chat/conversations/${conversationId}`,
    { signal },
  )
  return data.conversation
}

// One user and no name opens (or reuses) a direct message; anything else creates a group
export async function createConversation(userIds: number[], name?: string) {
  const data = await apiRequest<ConversationResponse>('/chat/conversations', {
    method: 'POST',
    body: name ? { userIds, name } : { userIds },
  })
  return data.conversation
}

export async function renameConversation(conversationId: number, name: string) {
  const data = await apiRequest<ConversationResponse>(`/chat/conversations/${conversationId}`, {
    method: 'PATCH',
    body: { name },
  })
  return data.conversation
}

export async function listMessages(
  conversationId: number,
  options: { before?: number; limit?: number; signal?: AbortSignal } = {},
) {
  const parameters = new URLSearchParams()
  if (options.before !== undefined) parameters.set('before', String(options.before))
  if (options.limit !== undefined) parameters.set('limit', String(options.limit))
  const query = parameters.size > 0 ? `?${parameters}` : ''

  return apiRequest<MessagePage>(
    `/chat/conversations/${conversationId}/messages${query}`,
    { signal: options.signal },
  )
}

export async function sendMessage(conversationId: number, content: string) {
  const data = await apiRequest<{ message: ChatMessage }>(
    `/chat/conversations/${conversationId}/messages`,
    { method: 'POST', body: { content } },
  )
  return data.message
}

export async function markConversationRead(conversationId: number) {
  await apiRequest<{ message: string }>(`/chat/conversations/${conversationId}/read`, {
    method: 'PATCH',
  })
}

export async function addMembers(conversationId: number, userIds: number[]) {
  const data = await apiRequest<ConversationResponse>(
    `/chat/conversations/${conversationId}/members`,
    { method: 'POST', body: { userIds } },
  )
  return data.conversation
}

export async function leaveConversation(conversationId: number) {
  await apiRequest<{ message: string }>(`/chat/conversations/${conversationId}/members/me`, {
    method: 'DELETE',
  })
}

export async function deleteConversation(conversationId: number) {
  await apiRequest(`/chat/conversations/${conversationId}`, {
    method: 'DELETE',
  })
}

export async function updateMemberRole(
  conversationId: number,
  userId: number,
  role: 'ADMIN' | 'MEMBER',
) {
  const data = await apiRequest<ConversationResponse>(
    `/chat/conversations/${conversationId}/members/${userId}/role`,
    {
      method: 'PATCH',
      body: { role },
    },
  )
  return data.conversation
}

export async function removeMember(conversationId: number, userId: number) {
  const data = await apiRequest<ConversationResponse>(
    `/chat/conversations/${conversationId}/members/${userId}`,
    { method: 'DELETE' },
  )

  return data.conversation
}

export async function deleteDirectConversation(
  conversationId: number,
): Promise<void> {
  await apiRequest(`/chat/conversations/${conversationId}/pm`,
    {method: 'DELETE'},
  )
}
