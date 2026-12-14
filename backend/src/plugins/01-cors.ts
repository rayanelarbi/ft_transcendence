import cors from '@fastify/cors'
import { type FastifyInstance, type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'

// FRONTEND_URL, plus the nginx frontend served by `make up` (HTTPS on 8443, HTTP 8080 redirects) and the Vite dev server.
// Also checked by the chat WebSocket, which CORS does not cover.
export function allowedOrigins(fastify: FastifyInstance) {
  return [
    fastify.config.FRONTEND_URL,
    'https://localhost:8443',
    'http://localhost:8080',
    'http://localhost:5173',
  ]
}

const corsPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(cors, {
    origin: allowedOrigins(fastify),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
}

export default fp(corsPlugin)
