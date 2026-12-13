import { type FastifyPluginAsync, type FastifyRequest } from 'fastify'
import type { RawData, WebSocket } from 'ws'
import { allowedOrigins } from '../../plugins/01-cors.ts'
import { getSessionUser } from '../../service/auth.ts'
import { canReadList, getListById } from '../../service/planner.ts'
import { findScheduleAccess } from '../../service/schedule.ts'
import { WS_CLOSE_SESSION_ENDED } from '../../schema/chatEvents.ts'
import { parseClientEvent, type PlannerViewer } from '../../schema/plannerEvents.ts'

const HEARTBEAT_MS = 30_000

// GET /planner/ws: live updates of the planner lists and shared schedules a tab
// has open (loaded by
// autoload under the /planner prefix). Authenticated like the REST routes, with
// the session cookie sent on the upgrade request. Same checks as /chat/ws.
const plannerSocketRoutes: FastifyPluginAsync = async (fastify) => {
  const origins = new Set(allowedOrigins(fastify))
  // The user loaded by preHandler, for the handler, which cannot wait for a query
  const viewerOf = new WeakMap<FastifyRequest, PlannerViewer>()

  fastify.get(
    '/ws',
    {
      websocket: true,
      onRequest: [fastify.authenticate],
      preHandler: async (request, reply) => {
        // CORS does not apply to WebSockets: without this check, any site could
        // open a socket with the user's cookies
        const { origin } = request.headers
        if (origin !== undefined && !origins.has(origin)) {
          return reply.code(403).send({ error: 'Origin not allowed' })
        }

        const sessionUser = await getSessionUser(
          fastify,
          request.user.id,
          request.user.sessionToken,
        )
        if (!sessionUser) {
          return reply.code(401).send({ error: 'Invalid session' })
        }
        viewerOf.set(request, {
          id: sessionUser.id,
          username: sessionUser.username,
          avatar: sessionUser.avatar,
        })
      },
    },
    // Synchronous on purpose: listeners must be attached before any await, or
    // the first messages could be lost
    (socket: WebSocket, request) => {
      const { id: userId, sessionToken } = request.user
      const viewer = viewerOf.get(request) ?? { id: userId, username: '', avatar: '' }
      const hub = fastify.plannerHub
      hub.registerUser(userId, socket)
      let alive = true
      let closed = false

      const join = async (listId: number) => {
        const list = await getListById(fastify, listId)
        // The socket may have closed during the query
        if (closed) return

        if (!list || !canReadList(list, userId) || !hub.join(listId, viewer, socket)) {
          socket.send(JSON.stringify({ type: 'join:refused', listId }))
          return
        }
        hub.sendPresence(listId)
      }

      const joinSchedule = async (scheduleId: number) => {
        const found = await findScheduleAccess(fastify, scheduleId, userId)
        if (closed) return

        if (!found || !fastify.scheduleHub.join(scheduleId, viewer, socket)) {
          socket.send(JSON.stringify({ type: 'join:refused', scheduleId }))
        }
      }

      socket.on('message', (data: RawData, isBinary: boolean) => {
        if (isBinary) return

        const event = parseClientEvent(data.toString())
        if (!event) return

        if (event.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }))
          return
        }

        if ('scheduleId' in event) {
          if (event.type === 'leave') {
            fastify.scheduleHub.leave(event.scheduleId, socket)
            return
          }
          joinSchedule(event.scheduleId).catch((error: unknown) => {
            fastify.log.error({ err: error }, 'schedule join failed')
          })
          return
        }

        if (event.type === 'leave') {
          if (hub.leave(event.listId, socket)) hub.sendPresence(event.listId)
          return
        }

        join(event.listId).catch((error: unknown) => {
          fastify.log.error({ err: error }, 'planner join failed')
        })
      })

      socket.on('pong', () => {
        alive = true
      })

      // Drops dead connections, and closes the socket when the session ends
      const heartbeat = setInterval(() => {
        if (!alive) {
          socket.terminate()
          return
        }

        alive = false
        socket.ping()

        getSessionUser(fastify, userId, sessionToken)
          .then((user) => {
            if (!user) socket.close(WS_CLOSE_SESSION_ENDED, 'Session ended')
          })
          .catch(() => undefined)
      }, HEARTBEAT_MS)

      socket.on('close', () => {
        closed = true
        clearInterval(heartbeat)

        for (const listId of hub.leaveAll(socket)) {
          hub.sendPresence(listId)
        }

        fastify.scheduleHub.leaveAll(socket)

        // Remove this socket from the user's connections
        hub.unregisterUser(socket)
      })

      socket.on('error', (error) => {
        fastify.log.warn({ err: error }, 'planner socket error')
      })
    },
  )
}

export default plannerSocketRoutes
