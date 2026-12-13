import Conf from '../config'
import { reconnectDelay } from './reconnectingSocket'

export type SocketHandlers = {
  onChanged: () => void
  onStatus: (open: boolean) => void
}

type Options = SocketHandlers & {
  url: string
  refreshSession: () => Promise<boolean>
  createSocket?: (url: string) => WebSocket // for the tests
  random?: () => number
}

export function analyticsSocketUrl() {
  return Conf.BACKEND_URL.replace(/^http/, 'ws') + '/analytics/ws'
}

// read as JSON: spaces, field order or extra fields don't matter, only the type
export function isChangedEvent(data: unknown) {
  if (typeof data !== 'string')
    return false
  try {
    const event: unknown = JSON.parse(data)
    return typeof event === 'object' && event !== null
      && (event as { type?: unknown }).type === 'analytics:changed'
  }
  catch {
    return false
  }
}

// keeps /analytics/ws open (reconnects like the chat) until we call the returned function
export function connectAnalyticsSocket(options: Options) {
  let socket: WebSocket | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  let stopped = false

  const connect = () => {
    const ws = options.createSocket ? options.createSocket(options.url) : new WebSocket(options.url)
    let opened = false
    socket = ws

    ws.onopen = () => {
      opened = true
      attempt = 0
      options.onStatus(true)
    }

    ws.onmessage = (event) => {
      if (isChangedEvent(event.data))
        options.onChanged()
    }

    ws.onclose = async () => {
      if (stopped || socket !== ws)
        return
      if (opened)
        options.onStatus(false)
      // never opened = refused, most of the time the 15 min token expired
      else
        await options.refreshSession()
      if (stopped)
        return
      retry = setTimeout(connect, reconnectDelay(attempt, options.random))
      attempt++
    }
  }

  connect()

  return () => {
    stopped = true
    clearTimeout(retry)
    socket?.close(1000)
  }
}
