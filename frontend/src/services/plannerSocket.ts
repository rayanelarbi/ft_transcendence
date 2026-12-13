import { reconnectDelay, WS_CLOSE_SESSION_ENDED, type SocketStatus } from './chatSocket'

// Mirrors backend/src/schema/plannerEvents.ts
export type PlannerViewer = { id: number; username: string; avatar: string }

export type ServerPlannerEvent =
  | { type: 'list:updated'; listId: number; by: number }
  | { type: 'list:removed'; listId: number }
  | { type: 'presence'; listId: number; viewers: PlannerViewer[] }
  | { type: 'join:refused'; listId: number }
  | { type: 'schedule:updated'; scheduleId: number; by: number }
  | { type: 'schedule:removed'; scheduleId: number }
  | { type: 'join:refused'; scheduleId: number }
  | { type: 'list:invited'; listId: number }
  | { type: 'list:send'; listId: number }

// What listeners receive: server events, plus the socket's own news.
// 'reconnected': events may have been missed while the socket was down.
export type PlannerSocketEvent =
  ServerPlannerEvent | { type: 'status'; status: SocketStatus } | { type: 'reconnected' }

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function isViewer(value: unknown): value is PlannerViewer {
  if (!value || typeof value !== 'object') return false
  const viewer = value as Record<string, unknown>
  return isId(viewer.id) && typeof viewer.username === 'string' && typeof viewer.avatar === 'string'
}

// Returns null for anything that is not a known, well-formed server event
export function parsePlannerEvent(raw: string): ServerPlannerEvent | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null

  const event = data as Record<string, unknown>

  if (isId(event.scheduleId) && !('listId' in event)) {
    switch (event.type) {
      case 'schedule:updated':
        return isId(event.by)
          ? { type: 'schedule:updated', scheduleId: event.scheduleId, by: event.by }
          : null
      case 'schedule:removed':
        return { type: 'schedule:removed', scheduleId: event.scheduleId }
      case 'join:refused':
        return { type: 'join:refused', scheduleId: event.scheduleId }
      default:
        return null
    }
  }

  if (!isId(event.listId)) return null

  switch (event.type) {
    case 'list:updated':
      return isId(event.by) ? { type: 'list:updated', listId: event.listId, by: event.by } : null
    case 'list:removed':
      return { type: 'list:removed', listId: event.listId }
    case 'join:refused':
      return { type: 'join:refused', listId: event.listId }
    case 'presence':
      return Array.isArray(event.viewers) && event.viewers.every(isViewer)
        ? { type: 'presence', listId: event.listId, viewers: event.viewers }
        : null
    case 'list:invited':
      return { type: 'list:invited', listId: event.listId as number }
    case 'list:send':
      return { type: 'list:send', listId: event.listId as number }
    default:
      return null
  }
}

type PlannerSocketOptions = {
  url: string
  // Renews the session cookie; called when the server refused or ended the session
  refreshSession: () => Promise<boolean>
  createSocket?: (url: string) => WebSocket
}

type Room = { listId: number } | { scheduleId: number }

const roomKey = (room: Room) =>
  'listId' in room ? `list:${room.listId}` : `schedule:${room.scheduleId}`

/**
 * One connection to /planner/ws that keeps itself open until stop(). It
 * remembers the lists and schedules joined, and joins them again after a
 * reconnection: the server forgets them when the connection drops.
 */
export class PlannerSocket {
  private readonly options: PlannerSocketOptions
  private readonly listeners = new Set<(event: PlannerSocketEvent) => void>()
  private readonly joined = new Map<string, Room>()
  private socket: WebSocket | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private hasOpened = false
  private stopped = true
  status: SocketStatus = 'stopped'

  constructor(options: PlannerSocketOptions) {
    this.options = options
  }

  subscribe(listener: (event: PlannerSocketEvent) => void) {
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

  join(listId: number) {
    this.joinRoom({ listId })
  }

  leave(listId: number) {
    this.leaveRoom({ listId })
  }

  joinSchedule(scheduleId: number) {
    this.joinRoom({ scheduleId })
  }

  leaveSchedule(scheduleId: number) {
    this.leaveRoom({ scheduleId })
  }

  private joinRoom(room: Room) {
    this.joined.set(roomKey(room), room)
    this.sendIfOpen({ type: 'join', ...room })
  }

  private leaveRoom(room: Room) {
    if (!this.joined.delete(roomKey(room))) return
    this.sendIfOpen({ type: 'leave', ...room })
  }

  private sendIfOpen(event: { type: 'join' | 'leave' } & Room) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(event))
  }

  private emit(event: PlannerSocketEvent) {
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
      for (const room of this.joined.values())
        socket.send(JSON.stringify({ type: 'join', ...room }))
      this.setStatus('open')
      if (this.hasOpened) this.emit({ type: 'reconnected' })
      this.hasOpened = true
    }

    socket.onmessage = (message: MessageEvent) => {
      if (this.socket !== socket || typeof message.data !== 'string') return
      const event = parsePlannerEvent(message.data)
      if (!event) return
      // A refused or deleted list or schedule is not joined again after a reconnection
      if (
        event.type === 'join:refused' ||
        event.type === 'list:removed' ||
        event.type === 'schedule:removed'
      )
        this.joined.delete(
          roomKey('listId' in event ? { listId: event.listId } : { scheduleId: event.scheduleId }),
        )
      this.emit(event)
    }

    socket.onclose = (close: CloseEvent) => {
      if (this.socket !== socket) return
      this.socket = null
      if (this.stopped) return

      // The upgrade was refused (often an expired access token) or the server
      // ended the session: renew it before retrying
      const sessionProblem = !opened || close.code === WS_CLOSE_SESSION_ENDED
      void this.scheduleRetry(sessionProblem)
    }
  }

  private async scheduleRetry(refreshFirst: boolean) {
    this.setStatus('reconnecting')
    // Retried even when the refresh fails: it also fails while offline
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
