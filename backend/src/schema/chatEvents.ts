import type { ChatMessage } from './chat.ts'

// Events the server pushes on /chat/ws. The socket only notifies: every change
// is made through the REST routes, and the client fetches what it needs.
export type ServerChatEvent =
  // A message the recipient may see (messages of users they blocked are not sent)
  | { type: 'message:new'; message: ChatMessage }
  // Something about the conversation changed (created, renamed, members, read):
  // fetch GET /chat/conversations/:id again
  | { type: 'conversation:updated'; conversationId: number }
  // The user is no longer a member (they left from another tab)
  | { type: 'conversation:removed'; conversationId: number }
  | { type: 'typing'; conversationId: number; userId: number }
  // A member read the conversation up to `lastReadAt` (read receipts; for the
  // reader's own tabs, the conversation has nothing unread anymore)
  | { type: 'conversation:read'; conversationId: number; userId: number; lastReadAt: string }
  // The user blocked or unblocked someone (maybe from another tab): fetch
  // GET /blocks again, and the conversations, whose messages may have changed
  | { type: 'blocks:updated' }
  | { type: 'friends:updated' }
  | { type: 'conversation:deleted'; conversationId: number }
  | { type: 'pong' }

// Events a client may send
export type ClientChatEvent =
  | { type: 'typing'; conversationId: number }
  | { type: 'ping' }

// Close codes sent with the reason
export const WS_CLOSE_SESSION_ENDED = 4001

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

// Returns null for anything that is not a known, well-formed client event.
export function parseClientEvent(raw: string): ClientChatEvent | null {
  let data: unknown

  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }

  if (!data || typeof data !== 'object') return null

  const event = data as Record<string, unknown>

  if (event.type === 'ping') return { type: 'ping' }

  if (event.type === 'typing' && isPositiveInteger(event.conversationId)) {
    return { type: 'typing', conversationId: event.conversationId }
  }

  return null
}
