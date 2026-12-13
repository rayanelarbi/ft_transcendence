import { type FastifyPluginAsync, type FastifyRequest } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import { isBlockedEitherWay } from '../../service/blocks.ts'
import { createNotification, createNotifications } from '../../service/notifications.ts'
import {
  addMembers,
  createGroup,
  createMessage,
  ensureGroupOwner,
  findBlockedAmong,
  findConversation,
  findDmPartnerId,
  findExistingUserIds,
  findMembership,
  getConversationSummary,
  getOrCreateDm,
  leaveConversation,
  listConversations,
  listMessages,
  markConversationRead,
  planConversation,
  renameConversation,
  updateMemberRole, 
  removeMember,
  deleteConversation,
  listMemberIds
} from '../../service/chat.ts'
import {
  notifyConversationDeleted,
  notifyConversationRead,
  notifyConversationRemoved,
  notifyConversationUpdated,
  notifyNewMessage,
} from '../../service/chatNotify.ts'
import {
  AddMembersSchema,
  type AddMembersRoute,
  CreateConversationSchema,
  type CreateConversationRoute,
  GetConversationSchema,
  type GetConversationRoute,
  GROUP_MAX_INVITES,
  LeaveConversationSchema,
  type LeaveConversationRoute,
  ListConversationsSchema,
  type ListConversationsRoute,
  ListMessagesSchema,
  type ListMessagesRoute,
  MarkReadSchema,
  type MarkReadRoute,
  RenameConversationSchema,
  type RenameConversationRoute,
  SendMessageSchema,
  type SendMessageRoute,
  UpdateMemberRoleSchema,
  type UpdateMemberRoleRoute,
  RemoveMemberSchema,
  type RemoveMemberRoute,
  DeleteConversationSchema,
  type DeleteConversationRoute,
} from '../../schema/chat.ts'
// Autoload only loads index.ts in a folder that has one: the socket route is
// registered here
import chatSocketRoutes from './ws.ts'
import { notifyAnalyticsChanged } from '../../service/analyticsHub.ts'

const MESSAGES_PAGE_DEFAULT = 50
const NOT_FOUND = 'Conversation not found'
const BLOCKED = 'You cannot message this user'
const PARTNER_DELETED = 'This account was deleted'

const chatRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(chatSocketRoutes)

  const sessionUserOf = (request: FastifyRequest) => getSessionUser(
    fastify,
    request.user.id,
    request.user.sessionToken,
  )

  fastify.get<ListConversationsRoute>(
    '/conversations',
    {
      onRequest: [fastify.authenticate],
      schema: ListConversationsSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const conversations = await listConversations(fastify, sessionUser.id)
      return reply.code(200).send({ conversations })
    },
  )

  fastify.post<CreateConversationRoute>(
    '/conversations',
    {
      onRequest: [fastify.authenticate],
      schema: CreateConversationSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const name = request.body.name?.trim()
      const plan = planConversation(sessionUser.id, request.body.userIds, name)

      if (plan.kind === 'invalid') {
        return reply.code(400).send({ error: 'You cannot start a conversation with yourself' })
      }

      const userIds = plan.kind === 'dm' ? [plan.otherUserId] : plan.memberIds
      const existing = await findExistingUserIds(fastify, userIds)

      if (existing.length !== userIds.length) {
        return reply.code(404).send({ error: 'User not found' })
      }

      if ((await findBlockedAmong(fastify, sessionUser.id, userIds)).length > 0) {
        return reply.code(403).send({ error: BLOCKED })
      }

      if (plan.kind === 'dm') {
        const { conversationId, created } = await getOrCreateDm(
          fastify,
          sessionUser.id,
          plan.otherUserId,
        )
        const conversation = await getConversationSummary(fastify, conversationId, sessionUser.id)

        if (!conversation) {
          return reply.code(404).send({ error: NOT_FOUND })
        }

        if (created) {
          await createNotifications(fastify, [plan.otherUserId], {
            actorId: sessionUser.id,
            type: 'CHAT_CONVERSATION_CREATED',
            resourceType: 'chat',
            resourceId: conversationId,
          })
          await notifyConversationUpdated(fastify, conversationId)
        }

        return reply.code(created ? 201 : 200).send({ conversation })
      }

      const conversationId = await createGroup(
        fastify,
        sessionUser.id,
        plan.memberIds,
        name ?? null,
      )
      const conversation = await getConversationSummary(fastify, conversationId, sessionUser.id)

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      await notifyConversationUpdated(fastify, conversationId)
      return reply.code(201).send({ conversation })
    },
  )

  fastify.get<GetConversationRoute>(
    '/conversations/:conversationId',
    {
      onRequest: [fastify.authenticate],
      schema: GetConversationSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params

      if (!await findMembership(fastify, conversationId, sessionUser.id)) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      const conversation = await getConversationSummary(fastify, conversationId, sessionUser.id)

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      return reply.code(200).send({ conversation })
    },
  )

  fastify.patch<RenameConversationRoute>(
    '/conversations/:conversationId',
    {
      onRequest: [fastify.authenticate],
      schema: RenameConversationSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params
      const target = await findMembership(fastify, conversationId, sessionUser.id)
        && await findConversation(fastify, conversationId)

      if (!target) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      if (!target.isGroup) {
        return reply.code(400).send({ error: 'Only a group can be renamed' })
      }

      await ensureGroupOwner(fastify, conversationId)
      const membership = await findMembership(fastify, conversationId, sessionUser.id)

      // if (membership?.role !== 'OWNER') {
      //   return reply.code(403).send({ error: 'Only the owner can rename this group' })
      // }
      if (membership?.role !== 'OWNER' && membership?.role !== 'ADMIN') {
        return reply.code(403).send({ error: 'Insufficient permissions to rename this group' })
      }

      const name = request.body.name.trim()
      if (target.name !== name && await renameConversation(fastify, conversationId, name)) {
        await createNotifications(fastify, await listMemberIds(fastify, conversationId), {
          actorId: sessionUser.id,
          type: 'CHAT_GROUP_RENAMED',
          resourceType: 'chat',
          resourceId: conversationId,
        })
      }
      await notifyConversationUpdated(fastify, conversationId)

      const conversation = await getConversationSummary(fastify, conversationId, sessionUser.id)

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      return reply.code(200).send({ conversation })
    },
  )

  fastify.get<ListMessagesRoute>(
    '/conversations/:conversationId/messages',
    {
      onRequest: [fastify.authenticate],
      schema: ListMessagesSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params

      if (!await findMembership(fastify, conversationId, sessionUser.id)) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      const page = await listMessages(fastify, conversationId, sessionUser.id, {
        before: request.query.before,
        limit: request.query.limit ?? MESSAGES_PAGE_DEFAULT,
      })

      return reply.code(200).send(page)
    },
  )

  fastify.post<SendMessageRoute>(
    '/conversations/:conversationId/messages',
    {
      onRequest: [fastify.authenticate],
      schema: SendMessageSchema,
      // Counted per account, not per IP: people on the same network (or two
      // test accounts on one machine) must not share a limit. authenticate runs
      // before the rate-limit hook, so request.user is set here.
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '10 seconds',
          keyGenerator: (request) => request.user ? `user:${request.user.id}` : request.ip,
        },
      },
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params
      const membership = await findMembership(fastify, conversationId, sessionUser.id)
      const conversation = membership && await findConversation(fastify, conversationId)

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      // A block in either direction closes a direct message, and so does the
      // other account being deleted: the conversation stays only as history
      if (!conversation.isGroup) {
        const partnerId = await findDmPartnerId(fastify, conversationId, sessionUser.id)

        if (partnerId === null) {
          return reply.code(410).send({ error: PARTNER_DELETED })
        }
        if (await isBlockedEitherWay(fastify, sessionUser.id, partnerId)) {
          return reply.code(403).send({ error: BLOCKED })
        }
      }

      const message = await createMessage(
        fastify,
        conversationId,
        sessionUser,
        request.body.content.trim(),
      )

      await notifyNewMessage(fastify, message)
      notifyAnalyticsChanged(fastify, sessionUser.id)
      return reply.code(201).send({ message })
    },
  )

  fastify.patch<MarkReadRoute>(
    '/conversations/:conversationId/read',
    {
      onRequest: [fastify.authenticate],
      schema: MarkReadSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params

      if (!await findMembership(fastify, conversationId, sessionUser.id)) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      const lastReadAt = await markConversationRead(fastify, conversationId, sessionUser.id)
      await notifyConversationRead(fastify, conversationId, sessionUser.id, lastReadAt)
      return reply.code(200).send({ message: 'Conversation marked as read' })
    },
  )

  fastify.post<AddMembersRoute>(
    '/conversations/:conversationId/members',
    {
      onRequest: [fastify.authenticate],
      schema: AddMembersSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params
      const target = await findMembership(fastify, conversationId, sessionUser.id)
        && await findConversation(fastify, conversationId)

      if (!target) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      if (!target.isGroup) {
        return reply.code(400).send({ error: 'Members can only be added to a group' })
      }

      await ensureGroupOwner(fastify, conversationId)
      const membership = await findMembership(fastify, conversationId, sessionUser.id)

      // if (membership?.role !== 'OWNER') {
      //   return reply.code(403).send({ error: 'Only the owner can add members' })
      // }
      if (membership?.role !== 'OWNER' && membership?.role !== 'ADMIN') {
        return reply.code(403).send({ error: 'Insufficient permissions to add members' })
      }

      const { userIds } = request.body

      if (userIds.includes(sessionUser.id)) {
        return reply.code(400).send({ error: 'You are already a member' })
      }

      const existing = await findExistingUserIds(fastify, userIds)

      if (existing.length !== userIds.length) {
        return reply.code(404).send({ error: 'User not found' })
      }

      if ((await findBlockedAmong(fastify, sessionUser.id, userIds)).length > 0) {
        return reply.code(403).send({ error: BLOCKED })
      }

      // The group may hold the owner plus GROUP_MAX_INVITES members
      const result = await addMembers(fastify, conversationId, userIds, GROUP_MAX_INVITES + 1)

      if (result.full) {
        return reply.code(400).send({ error: 'This group is full' })
      }

      if (result.added.length > 0) {
        for (const addedUserId of result.added) {
          await createNotification(fastify, {
            recipientId: addedUserId,
            actorId: sessionUser.id,
            type: 'CHAT_MEMBER_ADDED',
            resourceType: 'chat',
            resourceId: conversationId,
          })
        }
        await notifyConversationUpdated(fastify, conversationId)
      }
    
      const conversation = await getConversationSummary(fastify, conversationId, sessionUser.id)

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      return reply.code(200).send({ conversation })
    },
  )

  fastify.patch<UpdateMemberRoleRoute>(
    '/conversations/:conversationId/members/:userId/role',
    {
      onRequest: [fastify.authenticate],
      schema: UpdateMemberRoleSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId, userId } = request.params

      const target = await findMembership(fastify, conversationId, sessionUser.id)
        && await findConversation(fastify, conversationId)

      if (!target) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      if (!target.isGroup) {
        return reply.code(400).send({ error: 'Only group members have roles' })
      }

      await ensureGroupOwner(fastify, conversationId)

      const membership = await findMembership(fastify, conversationId, sessionUser.id)

      if (membership?.role !== 'OWNER') {
        return reply.code(403).send({ error: 'Only the owner can manage member roles' })
      }

      if (userId === sessionUser.id) {
        return reply.code(400).send({ error: 'You cannot change your own role' })
      }

      const targetMembership = await findMembership(fastify, conversationId, userId)

      if (!targetMembership) {
        return reply.code(404).send({ error: 'Member not found' })
      }

      if (targetMembership.role === 'OWNER') {
        return reply.code(400).send({ error: 'Cannot change the owner role' })
      }

      const updatedMembership = await updateMemberRole(
        fastify,
        conversationId,
        userId,
        request.body.role,
      )

      if (updatedMembership && request.body.role !== targetMembership.role) {
        await createNotifications(fastify, [userId], {
          actorId: sessionUser.id,
          type: request.body.role === 'ADMIN' ? 'CHAT_ADMIN_GRANTED' : 'CHAT_ADMIN_REVOKED',
          resourceType: 'chat',
          resourceId: conversationId,
        })
      }

      await notifyConversationUpdated(fastify, conversationId)

      const conversation = await getConversationSummary(
        fastify,
        conversationId,
        sessionUser.id,
      )

      if (!conversation) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      return reply.code(200).send({ conversation })
    },
  )


fastify.delete<RemoveMemberRoute>(
  '/conversations/:conversationId/members/:userId',
  {
    onRequest: [fastify.authenticate],
    schema: RemoveMemberSchema,
  },
  async (request, reply) => {
    const sessionUser = await sessionUserOf(request)

    if (!sessionUser) {
      return reply.code(401).send({ error: 'Invalid session' })
    }

    const { conversationId, userId } = request.params

    const target = await findMembership(fastify, conversationId, sessionUser.id)
      && await findConversation(fastify, conversationId)

    if (!target) {
      return reply.code(404).send({ error: NOT_FOUND })
    }

    if (!target.isGroup) {
      return reply.code(400).send({ error: 'Only group members can be removed' })
    }

    await ensureGroupOwner(fastify, conversationId)

    const membership = await findMembership(fastify, conversationId, sessionUser.id)

    if (membership?.role !== 'OWNER' && membership?.role !== 'ADMIN') {
      return reply.code(403).send({ error: 'Insufficient permissions to remove members' })
    }

    if (userId === sessionUser.id) {
      return reply.code(400).send({ error: 'You cannot remove yourself' })
    }

    const targetMembership = await findMembership(fastify, conversationId, userId)

    if (!targetMembership) {
      return reply.code(404).send({ error: 'Member not found' })
    }

    if (targetMembership.role === 'OWNER') {
      return reply.code(403).send({ error: 'Cannot remove the owner' })
    }

    if (membership.role === 'ADMIN' && targetMembership.role === 'ADMIN') {
      return reply.code(403).send({ error: 'Admins cannot remove other admins' })
    }

    await removeMember(fastify, conversationId, userId)

    await createNotification(fastify, {
          recipientId: userId,
          actorId: sessionUser.id,
          type: 'CHAT_MEMBER_DELETED',
          resourceType: 'chat',
          resourceId: conversationId,
          })

    await notifyConversationRemoved(fastify, conversationId, userId)
    await notifyConversationUpdated(fastify, conversationId)

    const conversation = await getConversationSummary(
      fastify,
      conversationId,
      sessionUser.id,
    )

    if (!conversation) {
      return reply.code(404).send({ error: NOT_FOUND })
    }

    return reply.code(200).send({ conversation })
  },
)

  fastify.delete<DeleteConversationRoute>(
      '/conversations/:conversationId',
      {
        onRequest: [fastify.authenticate],
        schema: DeleteConversationSchema,
      },
      async (request, reply) => {
        const sessionUser = await sessionUserOf(request)

        if (!sessionUser) {
          return reply.code(401).send({ error: 'Invalid session' })
        }

        const { conversationId } = request.params

        const target = await findMembership(
          fastify,
          conversationId,
          sessionUser.id,
        ) && await findConversation(fastify, conversationId)

        if (!target) {
          return reply.code(404).send({ error: NOT_FOUND })
        }

        if (!target.isGroup) {
          return reply.code(400).send({
            error: 'Only groups can be deleted this way',
          })
        }

        await ensureGroupOwner(fastify, conversationId)

        const membership = await findMembership(
          fastify,
          conversationId,
          sessionUser.id,
        )

        if (membership?.role !== 'OWNER') {
          return reply.code(403).send({
            error: 'Only the owner can delete this group',
          })
        }

        const members = await listMemberIds(fastify,conversationId,);
        await deleteConversation(fastify,conversationId);

        for (const member of members) {
          if (member === sessionUser.id)
            continue;
          await createNotification(fastify, {
            recipientId: member,
            actorId: sessionUser.id,
            type: 'CHAT_GROUP_DELETED',
            resourceType: 'chat',
            resourceId: conversationId,
          });
        }

        await notifyConversationDeleted(fastify, conversationId, members)

        return reply.code(200).send({
          message: 'Group deleted successfully',
        })
      },
    )


  fastify.delete<DeleteConversationRoute>(
    '/conversations/:conversationId/pm',
    {
      onRequest: [fastify.authenticate],
      schema: DeleteConversationSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request);

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' });
      }

      const { conversationId } = request.params;

      // Check membership and conversation
      const membership = await findMembership(
        fastify,
        conversationId,
        sessionUser.id,
      );

      const target = membership
        && await findConversation(fastify, conversationId);

      if (!target) {
        return reply.code(404).send({ error: NOT_FOUND });
      }

      // Only direct conversations can be deleted here
      if (target.isGroup) {
        return reply.code(400).send({
          error: 'This route is only for direct conversations',
        });
      }

      // Retrieve members before deletion
      const members = await listMemberIds(fastify, conversationId);

      // Delete conversation
      await deleteConversation(fastify, conversationId);

      // Notify the other member
      for (const memberId of members) {
        if (memberId === sessionUser.id) continue;

        await createNotification(fastify, {
          recipientId: memberId,
          actorId: sessionUser.id,
          type: 'CHAT_CONV_DELETED',
          resourceType: 'chat',
          resourceId: conversationId,
        });
      }

      // Notify realtime clients
      await notifyConversationDeleted(fastify, conversationId, members);

      return reply.code(200).send({
        message: 'Conversation deleted successfully',
      });
    },
  );



  fastify.delete<LeaveConversationRoute>(
    '/conversations/:conversationId/members/me',
    {
      onRequest: [fastify.authenticate],
      schema: LeaveConversationSchema,
    },
    async (request, reply) => {
      const sessionUser = await sessionUserOf(request)

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { conversationId } = request.params
      const membership = await findMembership(fastify, conversationId, sessionUser.id)
      const target = membership && await findConversation(fastify, conversationId)

      if (!target) {
        return reply.code(404).send({ error: NOT_FOUND })
      }

      if (!target.isGroup) {
        return reply.code(400).send({ error: 'You cannot leave a direct message' })
      }

      const { deleted, left } = await leaveConversation(fastify, conversationId, sessionUser.id)

      await notifyConversationRemoved(fastify, conversationId, sessionUser.id)
      if (!deleted) {
        if (left) {
          await createNotifications(fastify, await listMemberIds(fastify, conversationId), {
            actorId: sessionUser.id,
            type: 'CHAT_MEMBER_LEFT',
            resourceType: 'chat',
            resourceId: conversationId,
          })
        }
        await notifyConversationUpdated(fastify, conversationId)
      }

      return reply.code(200).send({ message: 'You left the group' })
    },
  )
}

export default chatRoutes
