import FastifyWebsocket from '@fastify/websocket'
import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import type { WebSocket } from 'ws'
import { ChatHub } from '../service/chatHub.ts'

declare module 'fastify' {
  interface FastifyInstance {
    chatHub: ChatHub<WebSocket>
  }
}

const websocketPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(FastifyWebsocket, {
    // Clients only send small JSON events (typing, ping)
    options: { maxPayload: 4 * 1024 },
  })

  fastify.decorate('chatHub', new ChatHub<WebSocket>())
}

export default fp(websocketPlugin)
