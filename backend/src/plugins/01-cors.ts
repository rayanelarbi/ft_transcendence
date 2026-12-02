import cors from '@fastify/cors'
import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'

const corsPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(cors, {
    // FRONTEND_URL, plus the nginx frontend served by `make up`
    origin: [fastify.config.FRONTEND_URL, 'http://localhost:8080', 'http://localhost:5173'],
	methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
}

export default fp(corsPlugin)
