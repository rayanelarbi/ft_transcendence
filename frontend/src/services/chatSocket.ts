import type { ChatMessage } from './chatApi'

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

export type SocketStatus = 'connecting' | 'open' | 'reconnecting' | 'stopped'

// What listeners receive: server events, plus the socket's own news.
// 'reconnected' means events may have been missed while the socket was down.
// 'sessionEnded': the server closed the session and it cannot be renewed (signed
// out from another device, password changed...): the socket stops for good.
export type ChatSocketEvent =
  | ServerChatEvent
  | { type: 'status'; status: SocketStatus }
  | { type: 'reconnected' }
  | { type: 'sessionEnded' }

export const WS_CLOSE_SESSION_ENDED = 4001
const TYPING_INTERVAL_MS = 2_000
const MAX_DELAY_MS = 30_000

// 1 s, 2 s, 4 s... up to 30 s, with jitter so tabs do not all retry at once
export function reconnectDelay(attempt: number, random: () => number = Math.random) {
  const base = Math.min(MAX_DELAY_MS, 1_000 * 2 ** attempt)
  return Math.round(base / 2 + random() * (base / 2))
}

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

type ChatSocketOptions = {
  url: string
  // Renews the session cookie; called when the server refused or ended the session
  refreshSession: () => Promise<boolean>
  createSocket?: (url: string) => WebSocket
}

// One connection to /chat/ws that keeps itself open until stop()
export class ChatSocket {
  private readonly options: ChatSocketOptions
  private readonly listeners = new Set<(event: ChatSocketEvent) => void>()
  private readonly lastTypingAt = new Map<number, number>()
  private socket: WebSocket | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private hasOpened = false
  private stopped = true
  status: SocketStatus = 'stopped'

  constructor(options: ChatSocketOptions) {
    this.options = options
  }

  subscribe(listener: (event: ChatSocketEvent) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start() {
    if (!this.stopped) return
    this.stopped = false
    this.connect()
  }

  stop() {
    this.stopped = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
    const socket = this.socket
    this.socket = null
    socket?.close(1000)
    this.setStatus('stopped')
  }

  // Reconnects now instead of waiting for the next retry (back online, tab shown)
  retryNow() {
    if (this.stopped || this.socket || !this.retryTimer) return
    clearTimeout(this.retryTimer)
    this.retryTimer = null
    this.connect()
  }

  // At most one typing event per conversation every 2 s
  sendTyping(conversationId: number, now = Date.now()) {
    if (this.socket?.readyState !== WebSocket.OPEN) return
    if (now - (this.lastTypingAt.get(conversationId) ?? 0) < TYPING_INTERVAL_MS) return

    this.lastTypingAt.set(conversationId, now)
    this.socket.send(JSON.stringify({ type: 'typing', conversationId }))
  }

  private emit(event: ChatSocketEvent) {
    for (const listener of this.listeners) listener(event)
  }

  private setStatus(status: SocketStatus) {
    if (this.status === status) return
    this.status = status
    this.emit({ type: 'status', status })
  }

  private connect() {
    this.setStatus(this.hasOpened ? 'reconnecting' : 'connecting')

    const socket = this.options.createSocket?.(this.options.url) ?? new WebSocket(this.options.url)
    let opened = false
    this.socket = socket

    socket.onopen = () => {
      if (this.socket !== socket) return
      opened = true
      this.attempt = 0
      this.setStatus('open')
      if (this.hasOpened) this.emit({ type: 'reconnected' })
      this.hasOpened = true
    }

    socket.onmessage = (message: MessageEvent) => {
      if (this.socket !== socket || typeof message.data !== 'string') return
      const event = parseServerEvent(message.data)
      if (event) this.emit(event)
    }

    socket.onclose = (close: CloseEvent) => {
      if (this.socket !== socket) return
      this.socket = null
      if (this.stopped) return

      // The upgrade was refused (no detail is given: often an expired 15 min
      // token) or the server ended the session: renew it before retrying
      if (close.code === WS_CLOSE_SESSION_ENDED) {
        void this.renewEndedSession()
        return
      }
      void this.scheduleRetry(!opened)
    }
  }

  // The server ended the session. A failed refresh means the refresh token was
  // revoked too: nothing to reconnect to. (A refused upgrade gives no reason, so
  // it is only retried: it may as well be the backend restarting.)
  private async renewEndedSession() {
    this.setStatus('reconnecting')
    if (await this.options.refreshSession()) {
      await this.scheduleRetry(false)
      return
    }
    if (this.stopped) return
    this.stop()
    this.emit({ type: 'sessionEnded' })
  }

  private async scheduleRetry(refreshFirst: boolean) {
    this.setStatus('reconnecting')
    if (refreshFirst) await this.options.refreshSession()
    if (this.stopped || this.retryTimer) return

    const delay = reconnectDelay(this.attempt)
    this.attempt += 1
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.stopped) this.connect()
    }, delay)
  }
}
