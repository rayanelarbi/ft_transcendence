import { type FastifyPluginAsync } from 'fastify'
import type { RawData, WebSocket } from 'ws'
import { allowedOrigins } from '../../plugins/01-cors.ts'
import { getSessionUser } from '../../service/auth.ts'
import { findMembership } from '../../service/chat.ts'
import { membersNotBlocking } from '../../service/chatNotify.ts'
import { parseClientEvent, WS_CLOSE_SESSION_ENDED } from '../../schema/chatEvents.ts'

const HEARTBEAT_MS = 30_000
// At most one typing event per conversation and socket in this interval
const TYPING_INTERVAL_MS = 2_000

// GET /chat/ws: the chat socket, registered by ./index.ts. Authenticated like
// the REST routes, with the session cookie sent on the upgrade request.
const chatSocketRoutes: FastifyPluginAsync = async (fastify) => {
  const origins = new Set(allowedOrigins(fastify))

  fastify.get(
    '/ws',
    {
      websocket: true,
      onRequest: [fastify.authenticate],
      preHandler: async (request, reply) => {
        // CORS does not apply to WebSockets: without this check, any site could
        // open a socket with the user's cookies. Browsers always send Origin;
        // other clients (tests, tools) may leave it out.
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
      },
    },
    // Synchronous on purpose: listeners must be attached before any await, or
    // the first messages could be lost
    (socket: WebSocket, request) => {
      const { id: userId, sessionToken } = request.user
      const lastTypingAt = new Map<number, number>()
      let alive = true

      fastify.chatHub.add(userId, socket)

      const relayTyping = async (conversationId: number) => {
        const now = Date.now()
        if (now - (lastTypingAt.get(conversationId) ?? 0) < TYPING_INTERVAL_MS) return
        lastTypingAt.set(conversationId, now)

        if (!(await findMembership(fastify, conversationId, userId))) return

        const recipients = (await membersNotBlocking(fastify, conversationId, userId)).filter(
          (id) => id !== userId,
        )
        fastify.chatHub.send(recipients, { type: 'typing', conversationId, userId })
      }

      socket.on('message', (data: RawData, isBinary: boolean) => {
        if (isBinary) return

        const event = parseClientEvent(data.toString())
        if (!event) return

        if (event.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }))
          return
        }

        relayTyping(event.conversationId).catch((error: unknown) => {
          fastify.log.error({ err: error }, 'chat typing relay failed')
        })
      })

      socket.on('pong', () => {
        alive = true
      })

      // Drops dead connections, and closes the socket when the session ends
      // (logout or password change give the user a new sessionToken)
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
        clearInterval(heartbeat)
        fastify.chatHub.remove(userId, socket)
      })

      socket.on('error', (error) => {
        fastify.log.warn({ err: error }, 'chat socket error')
      })
    },
  )
}

export default chatSocketRoutes
