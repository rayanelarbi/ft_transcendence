
import type { PlannerViewer, ServerPlannerEvent } from '../schema/plannerEvents.ts'
import type { HubSocket } from './chatHub.ts'

const OPEN = 1

export const MAX_ROOMS_PER_SOCKET = 20

type Member<Socket> = { socket: Socket; viewer: PlannerViewer }

export class PlannerHub<Socket extends HubSocket = HubSocket> {
  private readonly rooms = new Map<number, Map<Socket, Member<Socket>>>()
  private readonly roomsOf = new Map<Socket, Set<number>>()

  // All connected sockets, grouped by authenticated user
  private readonly users = new Map<number, Set<Socket>>()
  private readonly userOf = new Map<Socket, number>()

  // Register a socket when an authenticated user connects
  registerUser(userId: number, socket: Socket) {
    const sockets = this.users.get(userId) ?? new Set<Socket>()

    sockets.add(socket)
    this.users.set(userId, sockets)
    this.userOf.set(socket, userId)
  }

  // Remove a socket when the connection closes
  unregisterUser(socket: Socket) {
    const userId = this.userOf.get(socket)
    if (userId === undefined) return

    const sockets = this.users.get(userId)
    sockets?.delete(socket)

    if (sockets?.size === 0) {
      this.users.delete(userId)
    }

    this.userOf.delete(socket)
  }

  // Send an event to all connected tabs of one user
  sendToUser(userId: number, event: ServerPlannerEvent) {
    const data = JSON.stringify(event)
    let sent = 0

    for (const socket of this.users.get(userId) ?? []) {
      if (socket.readyState !== OPEN) continue

      try {
        socket.send(data)
        sent += 1
      } catch {
        // The close handler will remove the socket
      }
    }

    return sent
  }

  join(listId: number, viewer: PlannerViewer, socket: Socket) {
    const joined = this.roomsOf.get(socket) ?? new Set<number>()
    if (joined.has(listId)) return true
    if (joined.size >= MAX_ROOMS_PER_SOCKET) return false

    const room = this.rooms.get(listId) ?? new Map<Socket, Member<Socket>>()
    room.set(socket, { socket, viewer })
    this.rooms.set(listId, room)

    joined.add(listId)
    this.roomsOf.set(socket, joined)
    return true
  }

  leave(listId: number, socket: Socket) {
    const room = this.rooms.get(listId)
    if (!room?.delete(socket)) return false

    if (room.size === 0) this.rooms.delete(listId)

    const joined = this.roomsOf.get(socket)
    joined?.delete(listId)
    if (joined?.size === 0) this.roomsOf.delete(socket)

    return true
  }

  leaveAll(socket: Socket) {
    const listIds = [...(this.roomsOf.get(socket) ?? [])]
    for (const listId of listIds) this.leave(listId, socket)
    return listIds
  }

  closeRoom(listId: number) {
    for (const socket of [...(this.rooms.get(listId)?.keys() ?? [])]) {
      this.leave(listId, socket)
    }
  }

  viewers(listId: number) {
    const byId = new Map<number, PlannerViewer>()

    for (const { viewer } of this.rooms.get(listId)?.values() ?? []) {
      if (!byId.has(viewer.id)) byId.set(viewer.id, viewer)
    }

    return [...byId.values()]
  }

  send(listId: number, event: ServerPlannerEvent) {
    const data = JSON.stringify(event)
    let sent = 0

    for (const socket of this.rooms.get(listId)?.keys() ?? []) {
      if (socket.readyState !== OPEN) continue

      try {
        socket.send(data)
        sent += 1
      } catch {
        // Socket closing
      }
    }

    return sent
  }

  sendPresence(listId: number) {
    return this.send(listId, {
      type: 'presence',
      listId,
      viewers: this.viewers(listId)
    })
  }
}
