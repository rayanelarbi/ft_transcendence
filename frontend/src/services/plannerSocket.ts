import { ReconnectingSocket, type SocketLifecycleEvent } from './reconnectingSocket'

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

// What listeners receive: server events, plus the socket's own news
export type PlannerSocketEvent = ServerPlannerEvent | SocketLifecycleEvent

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
      return { type: 'list:invited', listId: event.listId }
    case 'list:send':
      return { type: 'list:send', listId: event.listId }
    default:
      return null
  }
}

type Room = { listId: number } | { scheduleId: number }

const roomKey = (room: Room) =>
  'listId' in room ? `list:${room.listId}` : `schedule:${room.scheduleId}`

/**
 * One connection to /planner/ws that keeps itself open until stop(). It
 * remembers the lists and schedules joined, and joins them again after a
 * reconnection: the server forgets them when the connection drops.
 */
export class PlannerSocket extends ReconnectingSocket<ServerPlannerEvent> {
  private readonly joined = new Map<string, Room>()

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

  protected parse(raw: string) {
    return parsePlannerEvent(raw)
  }

  protected onOpen(socket: WebSocket) {
    for (const room of this.joined.values()) socket.send(JSON.stringify({ type: 'join', ...room }))
  }

  // A refused or deleted list or schedule is not joined again after a reconnection
  protected onServerEvent(event: ServerPlannerEvent) {
    if (
      event.type === 'join:refused' ||
      event.type === 'list:removed' ||
      event.type === 'schedule:removed'
    )
      this.joined.delete(
        roomKey('listId' in event ? { listId: event.listId } : { scheduleId: event.scheduleId }),
      )
  }

  private joinRoom(room: Room) {
    this.joined.set(roomKey(room), room)
    this.sendIfOpen({ type: 'join', ...room })
  }

  private leaveRoom(room: Room) {
    if (!this.joined.delete(roomKey(room))) return
    this.sendIfOpen({ type: 'leave', ...room })
  }
}
