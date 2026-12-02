import type { FastifyInstance } from 'fastify'
import type { ChatMessage } from '../schema/chat.ts'
import { blockerIdsOf } from './blocks.ts'
import { listMemberIds } from './chat.ts'

// Pushes over /chat/ws never fail the REST request that caused them: the change
// is saved, and clients catch up with the REST routes when they reconnect.
async function safely(app: FastifyInstance, push: () => Promise<void>) {
  try {
    await push()
  } catch (error: unknown) {
    app.log.error({ err: error }, 'chat push failed')
  }
}

// Members of the conversation, minus the users who blocked `userId`
export async function membersNotBlocking(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  const [memberIds, blockers] = await Promise.all([
    listMemberIds(app, conversationId),
    blockerIdsOf(app, userId),
  ])

  return memberIds.filter((id) => !blockers.has(id))
}

// The sender's other tabs get the message too
export async function notifyNewMessage(app: FastifyInstance, message: ChatMessage) {
  await safely(app, async () => {
    const recipients = await membersNotBlocking(app, message.conversationId, message.senderId)
    app.chatHub.send(recipients, { type: 'message:new', message })
  })
}

// To every member, or only to `userIds` when given
export async function notifyConversationUpdated(
  app: FastifyInstance,
  conversationId: number,
  userIds?: number[],
) {
  await safely(app, async () => {
    const recipients = userIds ?? await listMemberIds(app, conversationId)
    app.chatHub.send(recipients, { type: 'conversation:updated', conversationId })
  })
}

export async function notifyConversationRemoved(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  await safely(app, async () => {
    app.chatHub.send([userId], { type: 'conversation:removed', conversationId })
  })
}
