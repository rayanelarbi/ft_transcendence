import { type FastifyPluginAsync } from 'fastify'

const rootRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() }
  })

  fastify.get('/health', async () => ({ status: 'ok' }))
}

export default rootRoute
