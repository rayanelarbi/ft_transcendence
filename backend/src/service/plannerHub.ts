import type { PlannerViewer, ServerPlannerEvent } from '../schema/plannerEvents.ts'
import type { HubSocket } from './chatHub.ts'

const OPEN = 1

// A socket may have this many lists open at once
export const MAX_ROOMS_PER_SOCKET = 20

type Member<Socket> = { socket: Socket; viewer: PlannerViewer }

// The sockets that have each planner list open: one room per list. A user has
// one socket per tab, and each tab joins the lists it shows.
// In memory, like ChatHub: this works while the backend runs as a single process.
export class PlannerHub<Socket extends HubSocket = HubSocket> {
  private readonly rooms = new Map<number, Map<Socket, Member<Socket>>>()
  private readonly roomsOf = new Map<Socket, Set<number>>()

  // Returns false when the socket already has too many lists open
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

  // Returns whether the socket was in the room
  leave(listId: number, socket: Socket) {
    const room = this.rooms.get(listId)
    if (!room?.delete(socket)) return false

    if (room.size === 0) this.rooms.delete(listId)

    const joined = this.roomsOf.get(socket)
    joined?.delete(listId)
    if (joined?.size === 0) this.roomsOf.delete(socket)
    return true
  }

  // For a closed socket; returns the lists it left
  leaveAll(socket: Socket) {
    const listIds = [...(this.roomsOf.get(socket) ?? [])]
    for (const listId of listIds) this.leave(listId, socket)
    return listIds
  }

  // Empties the room of a deleted list
  closeRoom(listId: number) {
    for (const socket of [...(this.rooms.get(listId)?.keys() ?? [])]) this.leave(listId, socket)
  }

  // The users who have the list open, each once, in the order they joined
  viewers(listId: number) {
    const byId = new Map<number, PlannerViewer>()
    for (const { viewer } of this.rooms.get(listId)?.values() ?? []) {
      if (!byId.has(viewer.id)) byId.set(viewer.id, viewer)
    }
    return [...byId.values()]
  }

  // Sends the event to every open socket in the room; returns how many got it
  send(listId: number, event: ServerPlannerEvent) {
    const data = JSON.stringify(event)
    let sent = 0

    for (const socket of this.rooms.get(listId)?.keys() ?? []) {
      if (socket.readyState !== OPEN) continue

      try {
        socket.send(data)
        sent += 1
      } catch {
        // A socket closing at this moment: its close handler removes it
      }
    }

    return sent
  }

  sendPresence(listId: number) {
    return this.send(listId, { type: 'presence', listId, viewers: this.viewers(listId) })
  }
}
