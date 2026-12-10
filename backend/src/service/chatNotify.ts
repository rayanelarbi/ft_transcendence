import type { FastifyInstance } from 'fastify'
import type { ChatMessage } from '../schema/chat.ts'
import { WS_CLOSE_SESSION_ENDED } from '../schema/chatEvents.ts'
import { blockerIdsOf } from './blocks.ts'
import { findDmId, listMemberIds } from './chat.ts'
import { createNotification } from './notifications.ts'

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

export function messageNotificationRecipientIds(
  memberIds: number[],
  senderId: number,
) {
  return memberIds.filter((id) => id !== senderId)
}

// The sender's other tabs get the message too
export async function notifyNewMessage(app: FastifyInstance, message: ChatMessage) {
  await safely(app, async () => {
    const recipients = await membersNotBlocking(app, message.conversationId, message.senderId)
    const results = await Promise.allSettled(
      messageNotificationRecipientIds(recipients, message.senderId).map(
        (recipientId) => createNotification(app, {
          recipientId,
          actorId: message.senderId,
          type: 'CHAT_MESSAGE_RECEIVED',
          resourceType: 'conversation',
          resourceId: message.conversationId,
        }),
      ),
    )

    for (const result of results) {
      if (result.status === 'rejected') {
        app.log.error({ err: result.reason }, 'chat notification creation failed')
      }
    }

    app.chatHub.send(recipients, { type: 'message:new', message })
  })
}

// To every member
export async function notifyConversationUpdated(app: FastifyInstance, conversationId: number) {
  await safely(app, async () => {
    const recipients = await listMemberIds(app, conversationId)
    app.chatHub.send(recipients, { type: 'conversation:updated', conversationId })
  })
}

export async function notifyConversationDeleted(app: FastifyInstance, conversationId: number) {
  await safely(app, async () => {
    const recipients = await listMemberIds(app, conversationId)
    app.chatHub.send(recipients, { type: 'conversation:deleted', conversationId })
  })
}

// To every member: the others update their read receipts, the reader's other
// tabs clear the unread count
export async function notifyConversationRead(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
  lastReadAt: string,
) {
  await safely(app, async () => {
    const recipients = await listMemberIds(app, conversationId)
    app.chatHub.send(recipients, { type: 'conversation:read', conversationId, userId, lastReadAt })
  })
}

// After `blockerId` blocked or unblocked `blockedId`: every tab of the blocker
// reloads its blocks and messages, and both users fetch their direct message
// again (it opens or closes for sending)
export async function notifyBlockChanged(
  app: FastifyInstance,
  blockerId: number,
  blockedId: number,
) {
  await safely(app, async () => {
    app.chatHub.send([blockerId], { type: 'blocks:updated' })

    const dmId = await findDmId(app, blockerId, blockedId)
    if (dmId !== null) {
      app.chatHub.send([blockedId], { type: 'conversation:updated', conversationId: dmId })
    }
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

// After an account was deleted: the members left in its conversations fetch them again
// (the user and their messages are gone), and its own open tabs are closed like an
// ended session, which sends them to the login page
export async function notifyAccountDeleted(
  app: FastifyInstance,
  userId: number,
  conversationIds: number[],
) {
  await safely(app, async () => {
    for (const conversationId of conversationIds) {
      const recipients = await listMemberIds(app, conversationId)
      app.chatHub.send(recipients, { type: 'conversation:updated', conversationId })
    }
  })

  for (const socket of app.chatHub.socketsOf(userId)) {
    try {
      socket.close(WS_CLOSE_SESSION_ENDED, 'Account deleted')
    } catch {
      // Already closing
    }
  }
}
