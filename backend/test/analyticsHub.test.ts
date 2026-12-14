import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import type { HubSocket } from '../src/service/chatHub.ts'
import { AnalyticsHub, CHANGED, notifyAnalyticsChanged } from '../src/service/analyticsHub.ts'

function fakeSocket(readyState = 1) {
  const sent: string[] = []
  const socket: HubSocket & { sent: string[] } = {
    readyState,
    sent,
    send: (data: string) => {
      sent.push(data)
    },
  }
  return socket
}

describe('AnalyticsHub', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('tells every open page of the user, a moment later', () => {
    const hub = new AnalyticsHub(1000)
    const firstTab = fakeSocket()
    const secondTab = fakeSocket()
    const other = fakeSocket()
    hub.add(1, firstTab)
    hub.add(1, secondTab)
    hub.add(2, other)

    hub.changed(1)
    expect(firstTab.sent).toEqual([])

    vi.advanceTimersByTime(1000)
    expect(firstTab.sent).toEqual([CHANGED])
    expect(secondTab.sent).toEqual([CHANGED])
    expect(other.sent).toEqual([])
  })

  it('sends one event for a burst of changes', () => {
    const hub = new AnalyticsHub(1000)
    const socket = fakeSocket()
    hub.add(1, socket)

    hub.changed(1)
    vi.advanceTimersByTime(400)
    hub.changed(1)
    hub.changed(1)
    vi.advanceTimersByTime(600)
    expect(socket.sent).toHaveLength(1)

    hub.changed(1)
    vi.advanceTimersByTime(1000)
    expect(socket.sent).toHaveLength(2)
  })

  it('does nothing for a user without an open page', () => {
    const hub = new AnalyticsHub(1000)
    hub.changed(3)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('skips closing sockets and forgets a user whose last page closed', () => {
    const hub = new AnalyticsHub(1000)
    const closing = fakeSocket(2)
    const open = fakeSocket()
    hub.add(1, closing)
    hub.add(1, open)

    hub.changed(1)
    vi.advanceTimersByTime(1000)
    expect(closing.sent).toEqual([])
    expect(open.sent).toHaveLength(1)

    hub.changed(1)
    hub.remove(1, closing)
    hub.remove(1, open)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is optional for the code that records activity', () => {
    expect(() => notifyAnalyticsChanged({} as FastifyInstance, 1)).not.toThrow()

    const hub = new AnalyticsHub(1000)
    const socket = fakeSocket()
    hub.add(1, socket)
    notifyAnalyticsChanged({ analyticsHub: hub } as unknown as FastifyInstance, 1)
    vi.advanceTimersByTime(1000)
    expect(socket.sent).toHaveLength(1)
  })
})
