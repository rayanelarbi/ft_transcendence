import FastifyWebsocket from '@fastify/websocket'
import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import type { WebSocket } from 'ws'
import { ChatHub } from '../service/chatHub.ts'
import { PlannerHub } from '../service/plannerHub.ts'

declare module 'fastify' {
  interface FastifyInstance {
    chatHub: ChatHub<WebSocket>
    plannerHub: PlannerHub<WebSocket>
    // Same rooms, one per shared schedule
    scheduleHub: PlannerHub<WebSocket>
  }
}

const websocketPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(FastifyWebsocket, {
    // Clients only send small JSON events (typing, join, ping)
    options: { maxPayload: 4 * 1024 },
  })

  fastify.decorate('chatHub', new ChatHub<WebSocket>())
  fastify.decorate('plannerHub', new PlannerHub<WebSocket>())
  fastify.decorate('scheduleHub', new PlannerHub<WebSocket>())
}

export default fp(websocketPlugin)
