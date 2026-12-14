import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectAnalyticsSocket, isChangedEvent } from './analyticsSocket'

// The part of a browser WebSocket the client uses
type FakeSocket = {
  onopen: (() => void) | null
  onmessage: ((message: { data: unknown }) => void) | null
  onclose: ((close: { code: number }) => void) | null
  close: (code?: number) => void
  closedWith?: number
}

function fakeSockets() {
  const created: FakeSocket[] = []
  const createSocket = () => {
    const socket: FakeSocket = {
      onopen: null,
      onmessage: null,
      onclose: null,
      close: (code) => {
        socket.closedWith = code
      },
    }
    created.push(socket)
    return socket as unknown as WebSocket
  }
  return { created, createSocket }
}

function connect(createSocket: () => WebSocket, refreshSession = vi.fn(async () => true)) {
  const onChanged = vi.fn()
  const onStatus = vi.fn()
  const stop = connectAnalyticsSocket({
    url: 'ws://test/analytics/ws',
    onChanged,
    onStatus,
    refreshSession,
    createSocket,
    random: () => 0,
  })
  return { onChanged, onStatus, refreshSession, stop }
}

describe('isChangedEvent', () => {
  it('only accepts the change event', () => {
    expect(isChangedEvent('{"type":"analytics:changed"}')).toBe(true)
    expect(isChangedEvent('{"type":"message:new"}')).toBe(false)
    expect(isChangedEvent('not json')).toBe(false)
  })

  it('reads the JSON instead of comparing the text', () => {
    expect(isChangedEvent('{ "type": "analytics:changed" }')).toBe(true)
    expect(isChangedEvent('{"userId":4,"type":"analytics:changed"}')).toBe(true)
    expect(isChangedEvent('"analytics:changed"')).toBe(false)
    expect(isChangedEvent('null')).toBe(false)
    expect(isChangedEvent({ type: 'analytics:changed' })).toBe(false)
  })
})

describe('connectAnalyticsSocket', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('reports the status and the changes', () => {
    const { created, createSocket } = fakeSockets()
    const { onChanged, onStatus } = connect(createSocket)

    created[0].onopen?.()
    expect(onStatus).toHaveBeenLastCalledWith(true)

    created[0].onmessage?.({ data: '{"type":"analytics:changed"}' })
    created[0].onmessage?.({ data: '{"type":"other"}' })
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('reconnects after a drop, without renewing the session', async () => {
    const { created, createSocket } = fakeSockets()
    const { onStatus, refreshSession } = connect(createSocket)
    created[0].onopen?.()

    created[0].onclose?.({ code: 1006 })
    expect(onStatus).toHaveBeenLastCalledWith(false)
    await vi.advanceTimersByTimeAsync(500)
    expect(created).toHaveLength(2)
    expect(refreshSession).not.toHaveBeenCalled()
  })

  it('renews the session first when the upgrade is refused', async () => {
    const { created, createSocket } = fakeSockets()
    const { refreshSession } = connect(createSocket)

    created[0].onclose?.({ code: 1006 })
    await vi.advanceTimersByTimeAsync(500)
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(created).toHaveLength(2)
  })

  it('closes for good once stopped', async () => {
    const { created, createSocket } = fakeSockets()
    const { stop, onStatus } = connect(createSocket)
    created[0].onopen?.()

    stop()
    expect(created[0].closedWith).toBe(1000)
    created[0].onclose?.({ code: 1000 })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(created).toHaveLength(1)
    expect(onStatus).toHaveBeenCalledTimes(1)
  })
})
