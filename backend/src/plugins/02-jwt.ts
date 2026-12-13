import { type FastifyPluginAsync, type FastifyRequest, type FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import FastifyJWT from '@fastify/jwt'

export const SESSION_COOKIE = 'sessionToken42'
export const SESSION_TTL_SECONDS = 15 * 60

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

export type AuthToken = {
  id: number
  username: string
  email: string
  sessionToken: string
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthToken
    user: AuthToken
  }
}

const jwtPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(FastifyJWT, {
    secret: fastify.config.JWT_SECRET,
    sign: {
      expiresIn: SESSION_TTL_SECONDS
    },
    cookie: {
      cookieName: SESSION_COOKIE,
      signed: true
    }
  })

  fastify.decorate(
    'authenticate',
    async function (request: FastifyRequest, reply: FastifyReply) {
      try {
        await request.jwtVerify()
      } catch {
        reply.code(401).send({ error: 'Unauthorized' })
        return
      }

      // A valid JWT is not enough: it must still match the user's current session.
      // Otherwise a token would keep working for up to 15 min after logout, a password
      // change or "log out other sessions".
      const session = await fastify.prisma.orm.public.User
        .where({ id: request.user.id, sessionToken: request.user.sessionToken })
        .select('id')
        .first()
      if (!session) {
        reply.code(401).send({ error: 'Unauthorized' })
        return
      }
    }
  )

  // authenticate, then 403 unless the account has the ADMIN role
  fastify.decorate(
    'requireAdmin',
    async function (request: FastifyRequest, reply: FastifyReply) {
      await fastify.authenticate(request, reply)
      if (reply.sent)
        return

      const user = await fastify.prisma.orm.public.User
        .where({ id: request.user.id })
        .select('role')
        .first()
      if (user?.role !== 'ADMIN') {
        reply.code(403).send({ error: 'Forbidden' })
        return
      }
    }
  )
}

export default fp(jwtPlugin)
