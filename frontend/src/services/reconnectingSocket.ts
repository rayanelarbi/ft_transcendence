export type SocketStatus = 'connecting' | 'open' | 'reconnecting' | 'stopped'

// What every reconnecting socket tells its listeners, on top of its server events.
// 'reconnected': events may have been missed while the socket was down.
// 'sessionEnded': the server closed the session and it cannot be renewed (signed
// out from another device, password changed...): the socket stops for good.
export type SocketLifecycleEvent =
  | { type: 'status'; status: SocketStatus }
  | { type: 'reconnected' }
  | { type: 'sessionEnded' }

export const WS_CLOSE_SESSION_ENDED = 4001
const MAX_DELAY_MS = 30_000
// WebSocket.CONNECTING, spelled out so it does not depend on the global
const CONNECTING = 0

// 1 s, 2 s, 4 s... up to 30 s, with jitter so tabs do not all retry at once
export function reconnectDelay(attempt: number, random: () => number = Math.random) {
  const base = Math.min(MAX_DELAY_MS, 1_000 * 2 ** attempt)
  return Math.round(base / 2 + random() * (base / 2))
}

// Closes a socket this class no longer tracks. One still connecting is closed
// once open: closing it earlier makes the browser log a connection error.
function release(socket: WebSocket) {
  socket.onmessage = null
  socket.onclose = null
  if (socket.readyState === CONNECTING) {
    socket.onopen = () => socket.close(1000)
    return
  }
  socket.onopen = null
  socket.close(1000)
}

export type ReconnectingSocketOptions = {
  url: string
  // Renews the session cookie; called when the server refused or ended the session
  refreshSession: () => Promise<boolean>
  createSocket?: (url: string) => WebSocket
}

/**
 * One WebSocket connection that keeps itself open until stop(): reconnects with
 * backoff, renews the session when the upgrade is refused or the session ends.
 * Subclasses only parse the server events and react to the connection opening.
 */
export abstract class ReconnectingSocket<ServerEvent> {
  private readonly options: ReconnectingSocketOptions
  private readonly listeners = new Set<(event: ServerEvent | SocketLifecycleEvent) => void>()
  protected socket: WebSocket | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private hasOpened = false
  private stopped = true
  // Bumped by stop(): async work started before it must not touch a restarted socket
  private generation = 0
  status: SocketStatus = 'stopped'

  constructor(options: ReconnectingSocketOptions) {
    this.options = options
  }

  // Returns null for anything that is not a known, well-formed server event
  protected abstract parse(raw: string): ServerEvent | null

  // The connection just opened, before listeners hear about it
  protected onOpen?(socket: WebSocket): void

  // A server event arrived, before listeners hear about it
  protected onServerEvent?(event: ServerEvent): void

  subscribe(listener: (event: ServerEvent | SocketLifecycleEvent) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  // Connects on the next tick: React StrictMode (dev) mounts, unmounts and mounts
  // again synchronously, and would otherwise open a socket only to close it at once
  start() {
    if (!this.stopped) return
    this.stopped = false
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.stopped) this.connect()
    }, 0)
  }

  stop() {
    this.stopped = true
    this.generation += 1
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
    const socket = this.socket
    this.socket = null
    if (socket) release(socket)
    this.setStatus('stopped')
  }

  // Reconnects now instead of waiting for the next retry (back online, tab shown)
  retryNow() {
    if (this.stopped || this.socket || !this.retryTimer) return
    clearTimeout(this.retryTimer)
    this.retryTimer = null
    this.connect()
  }

  protected sendIfOpen(event: object) {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(event))
    return true
  }

  private emit(event: ServerEvent | SocketLifecycleEvent) {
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
      this.onOpen?.(socket)
      this.setStatus('open')
      if (this.hasOpened) this.emit({ type: 'reconnected' })
      this.hasOpened = true
    }

    socket.onmessage = (message: MessageEvent) => {
      if (this.socket !== socket || typeof message.data !== 'string') return
      const event = this.parse(message.data)
      if (!event) return
      this.onServerEvent?.(event)
      this.emit(event)
    }

    socket.onclose = (close: CloseEvent) => {
      if (this.socket !== socket) return
      this.socket = null
      if (this.stopped) return

      if (close.code === WS_CLOSE_SESSION_ENDED) {
        void this.renewEndedSession()
        return
      }
      // A refused upgrade gives no reason (often an expired 15 min token, maybe the
      // backend restarting): renew the session, then retry whatever the outcome
      void this.scheduleRetry(!opened)
    }
  }

  // The server ended the session. A failed refresh means the refresh token was
  // revoked too: nothing to reconnect to.
  private async renewEndedSession() {
    const generation = this.generation
    this.setStatus('reconnecting')
    const renewed = await this.options.refreshSession()
    if (this.generation !== generation) return
    if (renewed) {
      await this.scheduleRetry(false)
      return
    }
    this.stop()
    this.emit({ type: 'sessionEnded' })
  }

  private async scheduleRetry(refreshFirst: boolean) {
    const generation = this.generation
    this.setStatus('reconnecting')
    if (refreshFirst) await this.options.refreshSession()
    // Stopped, restarted, or already reconnecting meanwhile: nothing to schedule
    if (this.generation !== generation || this.stopped || this.retryTimer || this.socket) return

    const delay = reconnectDelay(this.attempt)
    this.attempt += 1
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      if (!this.stopped) this.connect()
    }, delay)
  }
}
