import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatSocket, parseServerEvent, reconnectDelay, type ChatSocketEvent } from './chatSocket'

// Stand-in for the browser WebSocket, driven by the tests
class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  closedWith: number | null = null
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null

  constructor() {
    FakeSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }
  close(code: number) {
    this.closedWith = code
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  receive(data: unknown) {
    this.onmessage?.({ data: typeof data === 'string' ? data : JSON.stringify(data) })
  }
  drop(code = 1006) {
    this.readyState = 3
    this.onclose?.({ code })
  }
}

const latest = () => FakeSocket.instances.at(-1)!

// start() connects on the next tick
function start(socket: { start(): void }) {
  socket.start()
  vi.advanceTimersByTime(0)
}

function setup(refreshResult = true) {
  const refreshSession = vi.fn(async () => refreshResult)
  const socket = new ChatSocket({
    url: 'ws://test/chat/ws',
    refreshSession,
    createSocket: () => new FakeSocket() as unknown as WebSocket,
  })
  const events: ChatSocketEvent[] = []
  socket.subscribe((event) => events.push(event))
  return { socket, events, refreshSession }
}

const message = {
  id: 1,
  conversationId: 2,
  senderId: 3,
  senderName: 'bob',
  content: 'hi',
  createdAt: '2026-12-02T10:00:00Z',
}

describe('reconnectDelay', () => {
  it('doubles up to 30 s', () => {
    expect(reconnectDelay(0, () => 1)).toBe(1_000)
    expect(reconnectDelay(1, () => 1)).toBe(2_000)
    expect(reconnectDelay(3, () => 1)).toBe(8_000)
    expect(reconnectDelay(10, () => 1)).toBe(30_000)
  })

  it('waits at least half the delay', () => {
    expect(reconnectDelay(2, () => 0)).toBe(2_000)
  })
})

describe('parseServerEvent', () => {
  it('reads every known event', () => {
    expect(parseServerEvent(JSON.stringify({ type: 'message:new', message }))).toEqual({
      type: 'message:new',
      message,
    })
    expect(parseServerEvent('{"type":"conversation:updated","conversationId":4}')).toEqual({
      type: 'conversation:updated',
      conversationId: 4,
    })
    expect(parseServerEvent('{"type":"conversation:deleted","conversationId":4}')).toEqual({
      type: 'conversation:deleted',
      conversationId: 4,
    })
    expect(parseServerEvent('{"type":"conversation:removed","conversationId":4}')).toEqual({
      type: 'conversation:removed',
      conversationId: 4,
    })
    expect(parseServerEvent('{"type":"typing","conversationId":4,"userId":5}')).toEqual({
      type: 'typing',
      conversationId: 4,
      userId: 5,
    })
    expect(parseServerEvent('{"type":"blocks:updated"}')).toEqual({ type: 'blocks:updated' })
    expect(parseServerEvent('{"type":"friends:updated"}')).toEqual({ type: 'friends:updated' })
    expect(
      parseServerEvent(
        '{"type":"conversation:read","conversationId":4,"userId":5,"lastReadAt":"2026-12-02T10:00:00Z"}',
      ),
    ).toEqual({
      type: 'conversation:read',
      conversationId: 4,
      userId: 5,
      lastReadAt: '2026-12-02T10:00:00Z',
    })
  })

  it('refuses a message without its sender name or a read event without its time', () => {
    const withoutName = { ...message, senderName: undefined }
    expect(
      parseServerEvent(JSON.stringify({ type: 'message:new', message: withoutName })),
    ).toBeNull()
    expect(
      parseServerEvent('{"type":"conversation:read","conversationId":4,"userId":5}'),
    ).toBeNull()
  })

  it('refuses malformed or unknown events', () => {
    expect(parseServerEvent('{"type":"message:new","message":{"id":1}}')).toBeNull()
    expect(parseServerEvent('{"type":"typing","conversationId":4}')).toBeNull()
    expect(parseServerEvent('{"type":"pong"}')).toBeNull()
    expect(parseServerEvent('oops')).toBeNull()
  })
})

describe('ChatSocket', () => {
  beforeEach(() => {
    FakeSocket.instances = []
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', { OPEN: 1 })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reports its status and passes server events on', () => {
    const { socket, events } = setup()
    start(socket)
    latest().open()
    latest().receive({ type: 'message:new', message })
    latest().receive('garbage')

    expect(events).toEqual([
      { type: 'status', status: 'connecting' },
      { type: 'status', status: 'open' },
      { type: 'message:new', message },
    ])
  })

  it('reconnects after a drop and announces it', async () => {
    const { socket, events, refreshSession } = setup()
    start(socket)
    latest().open()
    latest().drop()
    expect(refreshSession).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1_000)
    expect(FakeSocket.instances).toHaveLength(2)
    latest().open()
    expect(events.at(-1)).toEqual({ type: 'reconnected' })
  })

  it('refreshes the session when the upgrade is refused', async () => {
    const { socket, refreshSession } = setup()
    start(socket)
    latest().drop()
    await vi.advanceTimersByTimeAsync(0)
    expect(refreshSession).toHaveBeenCalledTimes(1)
  })

  it('refreshes the session when the server ends it', async () => {
    const { socket, refreshSession } = setup()
    start(socket)
    latest().open()
    latest().drop(4001)
    await vi.advanceTimersByTimeAsync(0)
    expect(refreshSession).toHaveBeenCalledTimes(1)
  })

  it('reconnects when the ended session could be renewed', async () => {
    const { socket, events } = setup(true)
    start(socket)
    latest().open()
    latest().drop(4001)
    await vi.advanceTimersByTimeAsync(1_000)

    expect(FakeSocket.instances).toHaveLength(2)
    expect(events).not.toContainEqual({ type: 'sessionEnded' })
  })

  it('stops and announces it when the ended session cannot be renewed', async () => {
    const { socket, events } = setup(false)
    start(socket)
    latest().open()
    latest().drop(4001)
    await vi.advanceTimersByTimeAsync(60_000)

    expect(events.at(-1)).toEqual({ type: 'sessionEnded' })
    expect(socket.status).toBe('stopped')
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('keeps retrying a refused upgrade even if the refresh fails', async () => {
    const { socket, events } = setup(false)
    start(socket)
    latest().drop()
    await vi.advanceTimersByTimeAsync(1_000)

    expect(FakeSocket.instances).toHaveLength(2)
    expect(events).not.toContainEqual({ type: 'sessionEnded' })
  })

  it('backs off between failed attempts', async () => {
    const { socket } = setup()
    vi.spyOn(Math, 'random').mockReturnValue(1)
    start(socket)
    latest().drop()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(FakeSocket.instances).toHaveLength(2)
    latest().drop()
    await vi.advanceTimersByTimeAsync(1_999)
    expect(FakeSocket.instances).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(FakeSocket.instances).toHaveLength(3)
  })

  it('stays closed after stop()', async () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    const first = latest()
    socket.stop()
    expect(first.closedWith).toBe(1000)
    first.drop(1000)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
    expect(socket.status).toBe('stopped')
  })

  it('opens a single socket when started, stopped and started again at once', () => {
    const { socket } = setup()
    socket.start()
    socket.stop()
    start(socket)
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('waits for a socket still connecting to open before closing it', () => {
    const { socket, events } = setup()
    start(socket)
    const first = latest()
    socket.stop()
    expect(first.closedWith).toBeNull()

    first.open()
    expect(first.closedWith).toBe(1000)
    expect(events).not.toContainEqual({ type: 'status', status: 'open' })
  })

  it('ignores a session refresh that finishes after a restart', async () => {
    let finishRefresh: (ok: boolean) => void = () => undefined
    const socket = new ChatSocket({
      url: 'ws://test/chat/ws',
      refreshSession: () =>
        new Promise<boolean>((resolve) => {
          finishRefresh = resolve
        }),
      createSocket: () => new FakeSocket() as unknown as WebSocket,
    })
    start(socket)
    latest().drop()
    socket.stop()
    start(socket)
    latest().open()

    finishRefresh(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.instances).toHaveLength(2)
    expect(socket.status).toBe('open')
  })

  it('does not end a restarted socket because of an old failed refresh', async () => {
    let finishRefresh: (ok: boolean) => void = () => undefined
    const socket = new ChatSocket({
      url: 'ws://test/chat/ws',
      refreshSession: () =>
        new Promise<boolean>((resolve) => {
          finishRefresh = resolve
        }),
      createSocket: () => new FakeSocket() as unknown as WebSocket,
    })
    const events: ChatSocketEvent[] = []
    socket.subscribe((event) => events.push(event))
    start(socket)
    latest().open()
    latest().drop(4001)
    socket.stop()
    start(socket)
    latest().open()

    finishRefresh(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(events).not.toContainEqual({ type: 'sessionEnded' })
    expect(socket.status).toBe('open')
  })

  it('retries at once when asked', async () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    latest().drop()
    await vi.advanceTimersByTimeAsync(0)
    socket.retryNow()
    expect(FakeSocket.instances).toHaveLength(2)
  })

  it('throttles typing per conversation and only sends when open', () => {
    const { socket } = setup()
    start(socket)
    socket.sendTyping(7, 0)
    expect(latest().sent).toEqual([])

    latest().open()
    socket.sendTyping(7, 10_000)
    socket.sendTyping(7, 11_000)
    socket.sendTyping(8, 11_000)
    socket.sendTyping(7, 12_500)
    expect(latest().sent.map((data) => JSON.parse(data))).toEqual([
      { type: 'typing', conversationId: 7 },
      { type: 'typing', conversationId: 8 },
      { type: 'typing', conversationId: 7 },
    ])
  })
})
