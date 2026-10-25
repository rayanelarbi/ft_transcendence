import { type FastifyPluginAsync } from 'fastify'

const userRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/me',
    {
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const user = await fastify.prisma.orm.public.User
        .where({
          id: request.user.id,
          sessionToken: request.user.sessionToken,
        })
        .select(
          'id',
          'id42',
          'login42',
          'email',
          'avatar',
          'firstName',
          'lastName',
          'username',
          'registrationCompleted',
        )
        .first()

      if (!user) {
        reply.code(401).send({ error: 'Invalid session' })
        return
      }

      return { user }
    },
  )
}

export default userRoutes
