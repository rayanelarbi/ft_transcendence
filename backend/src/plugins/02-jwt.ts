import { type FastifyPluginAsync, type FastifyRequest, type FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import FastifyJWT from '@fastify/jwt'

export const SESSION_COOKIE = 'sessionToken42'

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
  await fastify.register(FastifyJWT, {
    secret: fastify.config.JWT_SECRET,
    sign: {
      expiresIn: '15m'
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
         console.log("AUTH REQUEST:", request.method, request.url);
          console.log("COOKIE NAMES:", Object.keys(request.cookies ?? {}));
        await request.jwtVerify()
      } catch(error: any) {
        console.error("AUTH ERROR :", error);
        console.error("AUTH ERROR CODE :", error.code);
        console.error("AUTH ERROR MESSAGE :", error.message);
        reply.code(401).send({
          error: 'Unauthorized',
        })
        return
      }
    }
  )
}

export default fp(jwtPlugin)
