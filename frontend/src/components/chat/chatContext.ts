import { createContext, useContext, type Dispatch } from 'react'
import type { BlockedUser } from '../../services/blockApi'
import type { ChatUser } from '../../services/chatApi'
import type { SocketStatus } from '../../services/chatSocket'
import type { ChatAction, ChatState } from '../../utils/chatState'

export type ChatContextValue = {
  state: ChatState
  dispatch: Dispatch<ChatAction>
  currentUserId: number | null
  listError: boolean
  isRefreshing: boolean
  reloadConversations: () => Promise<void>
  socketStatus: SocketStatus
  // Users typing in each conversation right now
  typing: Record<number, number[]>
  sendTyping: (conversationId: number) => void
  // The conversation on screen: its new messages are read at once
  setActiveConversation: (conversationId: number | null) => void
  unreadTotal: number
  // Incremented whenever another user sends a message, so notification UI can
  // refresh immediately while keeping the API as the source of truth.
  notificationRevision: number
  // Users I blocked (null until loaded)
  blockedUsers: BlockedUser[] | null
  blockedIds: Set<number>
  // Both reload conversations and the open thread; they throw when the request fails
  block: (user: ChatUser) => Promise<void>
  unblock: (userId: number) => Promise<void>
}

export const ChatContext = createContext<ChatContextValue | null>(null)

export function useChat() {
  const value = useContext(ChatContext)
  if (!value) throw new Error('useChat must be used inside <ChatProvider>')
  return value
}
