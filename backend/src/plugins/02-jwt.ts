import { type FastifyPluginAsync, type FastifyRequest, type FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import FastifyJWT from '@fastify/jwt'

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

type AuthToken = {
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
      expiresIn: '1h'
    },
    cookie: {
      cookieName: 'Cookie_Dough',
      signed: true
    }
  })

  fastify.decorate(
    'authenticate',
    async function (request: FastifyRequest, reply: FastifyReply) {
      try {
        await request.jwtVerify()
      } catch (err) {
        reply.send(err)
      }
    }
  )
}

export default fp(jwtPlugin)
