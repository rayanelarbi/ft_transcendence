import { type FastifyPluginAsync } from 'fastify'

const rootRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', async (request, reply) => {
    return { status: 'ok', timestamp: new Date().toISOString() }
  })
}

export default rootRoute