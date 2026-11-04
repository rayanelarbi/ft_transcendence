import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'

const userRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/me',
    {
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const user = await getSessionUser(fastify, request.user.id, request.user.sessionToken)

      if (!user) {
        reply.code(401).send({ error: 'Invalid session' })
        return
      }

      return { user }
    },
  )
}

export default userRoutes
