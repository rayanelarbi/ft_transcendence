import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SocketHandlers } from '../services/analyticsSocket'
import { startLiveUpdates, startPolling } from './useAnalyticsLive'

// The real one loads the app (i18n, localStorage); the socket is faked here anyway
vi.mock('../services/authApi', () => ({ refreshSession: vi.fn() }))

// A page whose visibility the test controls
function fakePage(visibilityState: DocumentVisibilityState = 'visible') {
  const events = new EventTarget()
  const page = {
    visibilityState,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    show() {
      page.visibilityState = 'visible'
      events.dispatchEvent(new Event('visibilitychange'))
    },
    hide() {
      page.visibilityState = 'hidden'
      events.dispatchEvent(new Event('visibilitychange'))
    },
  }
  return page
}

describe('startPolling', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('refreshes every 30 s while the page is visible', () => {
    const refresh = vi.fn()
    startPolling(refresh, 30_000, fakePage() as unknown as Document)

    vi.advanceTimersByTime(29_999)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60_000)
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('stops while the tab is hidden and refreshes at once when it comes back', () => {
    const refresh = vi.fn()
    const page = fakePage()
    startPolling(refresh, 30_000, page as unknown as Document)

    page.hide()
    vi.advanceTimersByTime(120_000)
    expect(refresh).not.toHaveBeenCalled()

    page.show()
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(30_000)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('does not poll a page opened in the background until it is shown', () => {
    const refresh = vi.fn()
    const page = fakePage('hidden')
    startPolling(refresh, 30_000, page as unknown as Document)

    vi.advanceTimersByTime(90_000)
    expect(refresh).not.toHaveBeenCalled()
    page.show()
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('stops for good once cleaned up', () => {
    const refresh = vi.fn()
    const page = fakePage()
    const stop = startPolling(refresh, 30_000, page as unknown as Document)

    stop()
    vi.advanceTimersByTime(90_000)
    page.hide()
    page.show()
    expect(refresh).not.toHaveBeenCalled()
  })
})

// A socket the test opens and closes by hand
function fakeSocket() {
  const socket = {
    handlers: null as SocketHandlers | null,
    closed: false,
    open: (handlers: SocketHandlers) => {
      socket.handlers = handlers
      return () => {
        socket.closed = true
      }
    },
  }
  return socket
}

describe('startLiveUpdates', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('polls until the socket opens, then refreshes on each change', () => {
    const refresh = vi.fn()
    const socket = fakeSocket()
    startLiveUpdates(refresh, {
      intervalMs: 30_000,
      page: fakePage() as unknown as Document,
      openSocket: socket.open,
    })

    vi.advanceTimersByTime(30_000)
    expect(refresh).toHaveBeenCalledTimes(1)

    socket.handlers?.onStatus(true)
    vi.advanceTimersByTime(120_000)
    expect(refresh).toHaveBeenCalledTimes(1)

    socket.handlers?.onChanged()
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('polls again while the socket is down and refreshes once it is back', () => {
    const refresh = vi.fn()
    const socket = fakeSocket()
    startLiveUpdates(refresh, {
      intervalMs: 30_000,
      page: fakePage() as unknown as Document,
      openSocket: socket.open,
    })
    socket.handlers?.onStatus(true)

    socket.handlers?.onStatus(false)
    vi.advanceTimersByTime(30_000)
    expect(refresh).toHaveBeenCalledTimes(1)

    socket.handlers?.onStatus(true)
    expect(refresh).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(120_000)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('closes the socket and stops polling once cleaned up', () => {
    const refresh = vi.fn()
    const socket = fakeSocket()
    const stop = startLiveUpdates(refresh, {
      intervalMs: 30_000,
      page: fakePage() as unknown as Document,
      openSocket: socket.open,
    })

    stop()
    vi.advanceTimersByTime(90_000)
    expect(socket.closed).toBe(true)
    expect(refresh).not.toHaveBeenCalled()
  })
})
