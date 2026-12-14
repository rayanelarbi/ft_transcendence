import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlannerSocket, parsePlannerEvent, type PlannerSocketEvent } from './plannerSocket'

// Stand-in for the browser WebSocket, driven by the tests
class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null

  constructor() {
    FakeSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }
  close() {
    this.readyState = 3
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  receive(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) })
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
const sentEvents = (socket: FakeSocket) => socket.sent.map((data) => JSON.parse(data))

function setup(refreshResult = true) {
  const refreshSession = vi.fn(async () => refreshResult)
  const socket = new PlannerSocket({
    url: 'ws://test/planner/ws',
    refreshSession,
    createSocket: () => new FakeSocket() as unknown as WebSocket,
  })
  const events: PlannerSocketEvent[] = []
  socket.subscribe((event) => events.push(event))
  return { socket, events, refreshSession }
}

const bob = { id: 3, username: 'bob', avatar: '/uploads/bob.png' }

describe('parsePlannerEvent', () => {
  it('reads the schedule events', () => {
    expect(parsePlannerEvent('{"type":"schedule:updated","scheduleId":4,"by":2}')).toEqual({
      type: 'schedule:updated',
      scheduleId: 4,
      by: 2,
    })
    expect(parsePlannerEvent('{"type":"schedule:removed","scheduleId":4}')).toEqual({
      type: 'schedule:removed',
      scheduleId: 4,
    })
    expect(parsePlannerEvent('{"type":"join:refused","scheduleId":4}')).toEqual({
      type: 'join:refused',
      scheduleId: 4,
    })
    expect(parsePlannerEvent('{"type":"schedule:updated","scheduleId":4}')).toBeNull()
  })

  it('reads every known event', () => {
    expect(parsePlannerEvent('{"type":"list:updated","listId":4,"by":2}')).toEqual({
      type: 'list:updated',
      listId: 4,
      by: 2,
    })
    expect(parsePlannerEvent('{"type":"list:removed","listId":4}')).toEqual({
      type: 'list:removed',
      listId: 4,
    })
    expect(parsePlannerEvent('{"type":"join:refused","listId":4}')).toEqual({
      type: 'join:refused',
      listId: 4,
    })
    expect(
      parsePlannerEvent(JSON.stringify({ type: 'presence', listId: 4, viewers: [bob] })),
    ).toEqual({ type: 'presence', listId: 4, viewers: [bob] })
    expect(parsePlannerEvent('{"type":"list:invited","listId":4}')).toEqual({
      type: 'list:invited',
      listId: 4,
    })
    expect(parsePlannerEvent('{"type":"list:send","listId":4}')).toEqual({
      type: 'list:send',
      listId: 4,
    })
  })

  it('refuses malformed events', () => {
    expect(parsePlannerEvent('{"type":"list:updated","listId":4}')).toBeNull()
    expect(parsePlannerEvent('{"type":"list:removed","listId":"4"}')).toBeNull()
    expect(parsePlannerEvent('{"type":"list:invited","listId":"4"}')).toBeNull()
    expect(parsePlannerEvent('{"type":"list:send"}')).toBeNull()
    expect(
      parsePlannerEvent(JSON.stringify({ type: 'presence', listId: 4, viewers: [{ id: 3 }] })),
    ).toBeNull()
    expect(parsePlannerEvent('{"type":"pong"}')).toBeNull()
    expect(parsePlannerEvent('garbage')).toBeNull()
  })
})

describe('PlannerSocket', () => {
  beforeEach(() => {
    FakeSocket.instances = []
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', { OPEN: 1 })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('joins a list once the socket is open', () => {
    const { socket } = setup()
    start(socket)
    socket.join(4)
    expect(latest().sent).toEqual([])

    latest().open()
    expect(sentEvents(latest())).toEqual([{ type: 'join', listId: 4 }])
  })

  it('passes server events on', () => {
    const { socket, events } = setup()
    start(socket)
    latest().open()
    latest().receive({ type: 'list:updated', listId: 4, by: 2 })

    expect(events.at(-1)).toEqual({ type: 'list:updated', listId: 4, by: 2 })
  })

  it('joins its lists again after a reconnection, and announces it', async () => {
    const { socket, events } = setup()
    start(socket)
    latest().open()
    socket.join(4)
    socket.join(5)
    socket.leave(5)
    latest().drop()

    await vi.advanceTimersByTimeAsync(1_000)
    latest().open()
    expect(sentEvents(latest())).toEqual([{ type: 'join', listId: 4 }])
    expect(events.at(-1)).toEqual({ type: 'reconnected' })
  })

  it('does not join again a list that was refused or deleted', async () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    socket.join(4)
    socket.join(5)
    latest().receive({ type: 'join:refused', listId: 4 })
    latest().receive({ type: 'list:removed', listId: 5 })
    latest().drop()

    await vi.advanceTimersByTimeAsync(1_000)
    latest().open()
    expect(latest().sent).toEqual([])
  })

  it('joins its lists and schedules again after a reconnection, not the removed ones', async () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    socket.join(4)
    socket.joinSchedule(4)
    socket.joinSchedule(5)
    latest().receive({ type: 'schedule:removed', scheduleId: 5 })
    expect(sentEvents(latest())).toEqual([
      { type: 'join', listId: 4 },
      { type: 'join', scheduleId: 4 },
      { type: 'join', scheduleId: 5 },
    ])
    latest().drop()

    await vi.advanceTimersByTimeAsync(1_000)
    latest().open()
    expect(sentEvents(latest())).toEqual([
      { type: 'join', listId: 4 },
      { type: 'join', scheduleId: 4 },
    ])
  })

  it('leaves a schedule without leaving the list of the same id', () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    socket.join(4)
    socket.joinSchedule(4)
    socket.leaveSchedule(4)

    expect(sentEvents(latest()).at(-1)).toEqual({ type: 'leave', scheduleId: 4 })
  })

  it('refreshes the session before retrying a refused upgrade', async () => {
    const { socket, refreshSession } = setup()
    start(socket)
    latest().drop()

    await vi.advanceTimersByTimeAsync(1_000)
    expect(refreshSession).toHaveBeenCalledOnce()
    expect(FakeSocket.instances).toHaveLength(2)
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

  it('stays closed after stop()', async () => {
    const { socket } = setup()
    start(socket)
    latest().open()
    socket.stop()
    latest().drop()

    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
  })
})
