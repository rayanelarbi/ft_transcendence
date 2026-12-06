import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { AnalyticsHub } from '../service/analyticsHub.ts'

declare module 'fastify' {
  interface FastifyInstance {
    analyticsHub: AnalyticsHub
  }
}

const analyticsHubPlugin: FastifyPluginAsync = async (fastify) => {
  const hub = new AnalyticsHub()

  fastify.decorate('analyticsHub', hub)
  fastify.addHook('onClose', async () => {
    hub.close()
  })
}

export default fp(analyticsHubPlugin)
