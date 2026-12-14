import type { ChatMessage } from './chatApi'
import { ReconnectingSocket, type SocketLifecycleEvent } from './reconnectingSocket'

export { reconnectDelay, WS_CLOSE_SESSION_ENDED, type SocketStatus } from './reconnectingSocket'

// Mirrors backend/src/schema/chatEvents.ts
export type ServerChatEvent =
  | { type: 'message:new'; message: ChatMessage }
  | { type: 'conversation:updated'; conversationId: number }
  | { type: 'conversation:deleted'; conversationId: number }
  | { type: 'conversation:removed'; conversationId: number }
  | { type: 'typing'; conversationId: number; userId: number }
  | { type: 'conversation:read'; conversationId: number; userId: number; lastReadAt: string }
  | { type: 'blocks:updated' }
  | { type: 'friends:updated' }

// What listeners receive: server events, plus the socket's own news
export type ChatSocketEvent = ServerChatEvent | SocketLifecycleEvent

const TYPING_INTERVAL_MS = 2_000

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as Record<string, unknown>
  return (
    isId(message.id) &&
    isId(message.conversationId) &&
    isId(message.senderId) &&
    typeof message.senderName === 'string' &&
    typeof message.content === 'string' &&
    typeof message.createdAt === 'string'
  )
}

// Returns null for anything that is not a known, well-formed server event
export function parseServerEvent(raw: string): ServerChatEvent | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null

  const event = data as Record<string, unknown>
  switch (event.type) {
    case 'message:new':
      return isMessage(event.message) ? { type: 'message:new', message: event.message } : null
    case 'conversation:updated':
    case 'conversation:deleted':
    case 'conversation:removed':
      return isId(event.conversationId)
        ? { type: event.type, conversationId: event.conversationId }
        : null
    case 'typing':
      return isId(event.conversationId) && isId(event.userId)
        ? { type: 'typing', conversationId: event.conversationId, userId: event.userId }
        : null
    case 'conversation:read':
      return isId(event.conversationId) &&
        isId(event.userId) &&
        typeof event.lastReadAt === 'string'
        ? {
            type: 'conversation:read',
            conversationId: event.conversationId,
            userId: event.userId,
            lastReadAt: event.lastReadAt,
          }
        : null
    case 'blocks:updated':
    case 'friends:updated':
      return { type: event.type }
    default:
      return null
  }
}

// One connection to /chat/ws that keeps itself open until stop()
export class ChatSocket extends ReconnectingSocket<ServerChatEvent> {
  private readonly lastTypingAt = new Map<number, number>()

  protected parse(raw: string) {
    return parseServerEvent(raw)
  }

  // At most one typing event per conversation every 2 s
  sendTyping(conversationId: number, now = Date.now()) {
    if (this.socket?.readyState !== WebSocket.OPEN) return
    if (now - (this.lastTypingAt.get(conversationId) ?? 0) < TYPING_INTERVAL_MS) return

    this.lastTypingAt.set(conversationId, now)
    this.sendIfOpen({ type: 'typing', conversationId })
  }
}
