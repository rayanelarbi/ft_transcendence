import cors from '@fastify/cors'
import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'

const corsPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(cors, {
    origin: fastify.config.FRONTEND_URL,
    credentials: true,
  })
}

export default fp(corsPlugin)
