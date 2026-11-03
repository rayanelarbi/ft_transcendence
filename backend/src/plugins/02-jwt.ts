import { type FastifyPluginAsync, type FastifyRequest, type FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import FastifyJWT from '@fastify/jwt'

const jwtSecret = process.env.JWT_SECRET ?? ''

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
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
  
  if (!jwtSecret) {
      throw new Error('JWT_SECRET is missing from .env')
    }

  await fastify.register(FastifyJWT, {
    secret: jwtSecret,
    // secret: fastify.config.JWT_SECRET,
    sign: {
      expiresIn: '15m'
    },
    cookie: {
      cookieName: 'sessionToken42',
      signed: true
    }
  })

  fastify.decorate(
    'authenticate',
    async function (request: FastifyRequest, reply: FastifyReply) {
      try {
        await request.jwtVerify()
      } catch {
        reply.code(401).send({
          error: 'Unauthorized',
        })
        return
      }
    }
  )
}

export default fp(jwtPlugin)
