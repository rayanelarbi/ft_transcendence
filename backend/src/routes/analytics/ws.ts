import { type FastifyPluginAsync } from 'fastify'
import type { WebSocket } from 'ws'
import { allowedOrigins } from '../../plugins/01-cors.ts'
import { getSessionUser } from '../../service/auth.ts'

// GET /analytics/ws : tells the open stats pages that the data changed.
// Same checks as the chat socket.
const analyticsSocketRoutes: FastifyPluginAsync = async (fastify) => {
  const origins = allowedOrigins(fastify)

  fastify.get(
    '/ws',
    {
      websocket: true,
      onRequest: [fastify.authenticate],
      preHandler: async (request, reply) => {
        // no CORS on websockets, so we check the origin ourselves
        const origin = request.headers.origin
        if (origin && !origins.includes(origin)) {
          return reply.code(403).send({ error: 'Origin not allowed' })
        }

        const user = await getSessionUser(fastify, request.user.id, request.user.sessionToken)
        if (!user) {
          return reply.code(401).send({ error: 'Invalid session' })
        }
      },
    },
    (socket: WebSocket, request) => {
      const userId = request.user.id
      let alive = true

      fastify.analyticsHub.add(userId, socket)

      // ping every 30s to drop dead connections
      socket.on('pong', () => {
        alive = true
      })
      const ping = setInterval(() => {
        if (!alive) {
          socket.terminate()
          return
        }
        alive = false
        socket.ping()
      }, 30_000)

      socket.on('close', () => {
        clearInterval(ping)
        fastify.analyticsHub.remove(userId, socket)
      })

      socket.on('error', (err) => {
        fastify.log.warn({ err }, 'analytics socket error')
      })
    },
  )
}

export default analyticsSocketRoutes
