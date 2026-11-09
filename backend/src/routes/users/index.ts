import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import { findUserByUsername, updateUsername } from '../../service/users.ts'
import { UpdateUsernameSchema, type UpdateUsernameRoute } from '../../schema/users.ts'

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

  fastify.patch<UpdateUsernameRoute>(
    '/me',
    {
      onRequest: [fastify.authenticate],
      schema: UpdateUsernameSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { username } = request.body
      const existingUser = await findUserByUsername(fastify, username)

      if (existingUser && existingUser.id !== sessionUser.id) {
        return reply.code(409).send({ error: 'Username already in use' })
      }

      await updateUsername(fastify, sessionUser.id, username)

      const user = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      return { user }
    },
  )
}

export default userRoutes
