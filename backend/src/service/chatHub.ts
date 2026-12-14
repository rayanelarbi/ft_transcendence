import type { ServerChatEvent } from '../schema/chatEvents.ts'

// The part of a ws WebSocket the hub uses, so tests can pass a fake one
export type HubSocket = {
  readyState: number
  send: (data: string) => void
}

const OPEN = 1

// Open chat sockets by user. A user has one socket per open tab.
// In memory: this works while the backend runs as a single process.
export class ChatHub<Socket extends HubSocket = HubSocket> {
  private readonly sockets = new Map<number, Set<Socket>>()

  add(userId: number, socket: Socket) {
    const userSockets = this.sockets.get(userId) ?? new Set<Socket>()
    userSockets.add(socket)
    this.sockets.set(userId, userSockets)
  }

  remove(userId: number, socket: Socket) {
    const userSockets = this.sockets.get(userId)
    if (!userSockets) return

    userSockets.delete(socket)
    if (userSockets.size === 0) this.sockets.delete(userId)
  }

  isConnected(userId: number) {
    return this.sockets.has(userId)
  }

  socketsOf(userId: number): Socket[] {
    return [...(this.sockets.get(userId) ?? [])]
  }

  get connectionCount() {
    let count = 0
    for (const userSockets of this.sockets.values()) count += userSockets.size
    return count
  }

  // Sends the event to every open socket of these users; returns how many got it.
  send(userIds: Iterable<number>, event: ServerChatEvent) {
    const data = JSON.stringify(event)
    let sent = 0

    for (const userId of new Set(userIds)) {
      for (const socket of this.sockets.get(userId) ?? []) {
        if (socket.readyState !== OPEN) continue

        try {
          socket.send(data)
          sent += 1
        } catch {
          // A socket closing at this moment: its close handler removes it
        }
      }
    }

    return sent
  }
}
