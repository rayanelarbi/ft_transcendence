import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import FastifyRateLimit from '@fastify/rate-limit'

// Off by default: routes opt in with `config: { rateLimit: { ... } }`
const rateLimitPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(FastifyRateLimit, { global: false })
}

export default fp(rateLimitPlugin)
