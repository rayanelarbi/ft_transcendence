import type { FastifyInstance } from 'fastify'
import type { HubSocket } from './chatHub.ts'

export const CHANGED = JSON.stringify({ type: 'analytics:changed' })

// Open stats pages per user (1 socket per tab). We only ever say "your data changed",
// the page reloads its report itself. In memory like ChatHub.
export class AnalyticsHub {
  private sockets = new Map<number, Set<HubSocket>>()
  private timers = new Map<number, ReturnType<typeof setTimeout>>()
  private delay: number

  // wait a bit before sending, a 42 sync writes a lot of rows at once
  constructor(delay = 1000) {
    this.delay = delay
  }

  add(userId: number, socket: HubSocket) {
    if (!this.sockets.has(userId)) this.sockets.set(userId, new Set())
    this.sockets.get(userId)!.add(socket)
  }

  remove(userId: number, socket: HubSocket) {
    const sockets = this.sockets.get(userId)
    sockets?.delete(socket)
    if (sockets?.size === 0) {
      this.sockets.delete(userId)
      clearTimeout(this.timers.get(userId))
      this.timers.delete(userId)
    }
  }

  changed(userId: number) {
    if (!this.sockets.has(userId) || this.timers.has(userId)) return

    this.timers.set(
      userId,
      setTimeout(() => {
        this.timers.delete(userId)
        for (const socket of this.sockets.get(userId) ?? []) {
          if (socket.readyState === 1) socket.send(CHANGED)
        }
      }, this.delay),
    )
  }

  close() {
    for (const timer of this.timers.values()) clearTimeout(timer)
    this.timers.clear()
  }
}

// call this everywhere something shown on the stats page changes
export function notifyAnalyticsChanged(app: FastifyInstance, userId: number) {
  app.analyticsHub?.changed(userId)
}
