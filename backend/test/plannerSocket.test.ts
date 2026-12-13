import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WebSocket } from 'ws'
import websocketPlugin from '../src/plugins/07-websocket.ts'
import plannerSocketRoutes from '../src/routes/planner/ws.ts'
import { getSessionUser } from '../src/service/auth.ts'
import { getListById } from '../src/service/planner.ts'
import { findScheduleAccess } from '../src/service/schedule.ts'

// Only the socket wiring is tested here: the database queries are stubbed
vi.mock('../src/service/auth.ts', () => ({ getSessionUser: vi.fn() }))
vi.mock('../src/service/planner.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../src/service/planner.ts')>(),
  getListById: vi.fn(),
}))
vi.mock('../src/service/schedule.ts', () => ({ findScheduleAccess: vi.fn() }))

const ada = { id: 7, username: 'ada', avatar: '/a/7.png' }
const readableList = { ownerId: 7, allowedToRead: [], allowedToModify: [] }

const app = Fastify()

beforeAll(async () => {
  app.decorate('config', { FRONTEND_URL: 'http://front.test' } as never)
  // Stands in for the JWT check of plugins/02-jwt.ts
  app.decorate('authenticate', async (request: FastifyRequest, _reply: FastifyReply) => {
    request.user = { id: ada.id, username: ada.username, email: 'ada@peerly.test', sessionToken: 'session' }
  })
  await app.register(websocketPlugin)
  await app.register(plannerSocketRoutes, { prefix: '/planner' })
  await app.ready()
})

afterAll(() => app.close())

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getSessionUser).mockResolvedValue(ada as never)
})

// A query that resolves when the test says so
function pending<T>() {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function nextMessage(socket: WebSocket, type: string) {
  return new Promise<Record<string, unknown>>((resolve) => {
    const onMessage = (data: Buffer) => {
      const event = JSON.parse(data.toString())
      if (event.type !== type) return
      socket.off('message', onMessage)
      resolve(event)
    }
    socket.on('message', onMessage)
  })
}

// Messages are handled in order: once the pong is back, everything sent before was handled
async function roundTrip(socket: WebSocket) {
  const pong = nextMessage(socket, 'pong')
  socket.send(JSON.stringify({ type: 'ping' }))
  await pong
}

describe('/planner/ws', () => {
  it('joins a readable list and sends its viewers', async () => {
    vi.mocked(getListById).mockResolvedValue(readableList as never)
    const socket = await app.injectWS('/planner/ws')
    const presence = nextMessage(socket, 'presence')

    socket.send(JSON.stringify({ type: 'join', listId: 4 }))

    expect(await presence).toEqual({ type: 'presence', listId: 4, viewers: [ada] })
    socket.terminate()
  })

  it('does not keep a list left while its access check was running', async () => {
    const query = pending<typeof readableList>()
    vi.mocked(getListById).mockReturnValue(query.promise as never)
    const socket = await app.injectWS('/planner/ws')

    socket.send(JSON.stringify({ type: 'join', listId: 5 }))
    socket.send(JSON.stringify({ type: 'leave', listId: 5 }))
    await roundTrip(socket)
    query.resolve(readableList)
    await roundTrip(socket)

    expect(app.plannerHub.viewers(5)).toEqual([])
    socket.terminate()
  })

  it('does not keep a schedule left while its access check was running', async () => {
    const query = pending<object>()
    vi.mocked(findScheduleAccess).mockReturnValue(query.promise as never)
    const socket = await app.injectWS('/planner/ws')

    socket.send(JSON.stringify({ type: 'join', scheduleId: 6 }))
    socket.send(JSON.stringify({ type: 'leave', scheduleId: 6 }))
    await roundTrip(socket)
    query.resolve({})
    await roundTrip(socket)

    expect(app.scheduleHub.viewers(6)).toEqual([])
    socket.terminate()
  })
})
