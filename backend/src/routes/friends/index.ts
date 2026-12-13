import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import { notifyAnalyticsChanged } from '../../service/analyticsHub.ts'
import { isBlockedEitherWay } from '../../service/blocks.ts'
import {
  acceptFriendRequest,
  createFriendRequest,
  createPairKey,
  deleteFriendship,
  findFriendshipById,
  findFriendshipByPairKey,
  findFriendTarget,
  isUniqueConstraintViolation,
  listAcceptedFriends,
  listPendingFriendRequests,
} from '../../service/friends.ts'
import { createNotification } from '../../service/notifications.ts'
import {
  AcceptFriendRequestSchema,
  type AcceptFriendRequestRoute,
  CreateFriendRequestSchema,
  type CreateFriendRequestRoute,
  DeleteFriendRequestSchema,
  type DeleteFriendRequestRoute,
  DeleteFriendshipSchema,
  type DeleteFriendshipRoute,
  ListFriendsSchema,
  type ListFriendsRoute,
  ListFriendRequestsSchema,
  type ListFriendRequestsRoute,
} from '../../schema/friends.ts'

const friendRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<ListFriendsRoute>(
    '/',
    {
      onRequest: [fastify.authenticate],
      schema: ListFriendsSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const friends = await listAcceptedFriends(fastify, sessionUser.id)
      return reply.code(200).send({ friends })
    },
  )

  fastify.get<ListFriendRequestsRoute>(
    '/requests',
    {
      onRequest: [fastify.authenticate],
      schema: ListFriendRequestsSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      return listPendingFriendRequests(fastify, sessionUser.id)
    },
  )

  fastify.post<CreateFriendRequestRoute>(
    '/requests',
    {
      onRequest: [fastify.authenticate],
      schema: CreateFriendRequestSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const { addresseeId } = request.body

      if (addresseeId === sessionUser.id) {
        return reply.code(400).send({ error: 'You cannot send a friend request to yourself' })
      }

      const addressee = await findFriendTarget(fastify, addresseeId)

      if (!addressee) {
        return reply.code(404).send({ error: 'User not found' })
      }

      if (await isBlockedEitherWay(fastify, sessionUser.id, addresseeId)) {
        return reply.code(403).send({ error: 'You cannot send a friend request to this user' })
      }

      const pairKey = createPairKey(sessionUser.id, addresseeId)
      const existingFriendship = await findFriendshipByPairKey(fastify, pairKey)

      if (existingFriendship) {
        return reply.code(200).send({ status: 'already_exists' })
      }

      try {
        const friendRequest = await createFriendRequest(
          fastify,
          sessionUser.id,
          addresseeId,
        )

        await createNotification(fastify, {
          recipientId: addresseeId,
          actorId: sessionUser.id,
          type: 'FRIEND_REQUEST_RECEIVED',
          resourceType: 'friendship',
          resourceId: friendRequest.id,
        })

        fastify.chatHub.send([sessionUser.id, addresseeId], { type: 'friends:updated' })
        return reply.code(201).send({ request: friendRequest })
      } catch (error: unknown) {
        if (isUniqueConstraintViolation(error)) {
          return reply.code(200).send({ status: 'already_exists' })
        }

        throw error
      }
    },
  )

  fastify.patch<AcceptFriendRequestRoute>(
    '/requests/:requestId/accept',
    {
      onRequest: [fastify.authenticate],
      schema: AcceptFriendRequestSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const friendRequest = await findFriendshipById(
        fastify,
        request.params.requestId,
      )

      if (!friendRequest) {
        return reply.code(404).send({ error: 'Friend request not found' })
      }

      if (friendRequest.addresseeId !== sessionUser.id) {
        return reply.code(403).send({ error: 'Only the recipient can accept this request' })
      }

      if (friendRequest.status !== 'PENDING') {
        return reply.code(409).send({ error: 'Friend request is no longer pending' })
      }

      const acceptedRequest = await acceptFriendRequest(
        fastify,
        friendRequest.id,
      )

      if (!acceptedRequest) {
        return reply.code(404).send({ error: 'Friend request not found' })
      }

      await createNotification(fastify, {
        recipientId: friendRequest.requesterId,
        actorId: sessionUser.id,
        type: 'FRIEND_REQUEST_ACCEPTED',
        resourceType: 'friendship',
        resourceId: friendRequest.id,
      })

      notifyAnalyticsChanged(fastify, friendRequest.requesterId)
      notifyAnalyticsChanged(fastify, friendRequest.addresseeId)
      fastify.chatHub.send([friendRequest.requesterId, friendRequest.addresseeId], { type: 'friends:updated' })
      return reply.code(200).send({ request: acceptedRequest })
    },
  )

  fastify.delete<DeleteFriendRequestRoute>(
    '/requests/:requestId/reject',
    {
      onRequest: [fastify.authenticate],
      schema: DeleteFriendRequestSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const friendRequest = await findFriendshipById(
        fastify,
        request.params.requestId,
      )

      if (!friendRequest) {
        return reply.code(404).send({ error: 'Friend request not found' })
      }

      if (friendRequest.addresseeId !== sessionUser.id) {
        return reply.code(403).send({ error: 'Only the recipient can reject this request' })
      }

      if (friendRequest.status !== 'PENDING') {
        return reply.code(409).send({ error: 'Friend request is no longer pending' })
      }

      await deleteFriendship(fastify, friendRequest.id)

      await createNotification(fastify, {
        recipientId: friendRequest.requesterId,
        actorId: sessionUser.id,
        type: 'FRIEND_REQUEST_REJECTED',
        resourceType: 'friendship',
        resourceId: friendRequest.id,
      })

      fastify.chatHub.send([friendRequest.requesterId, friendRequest.addresseeId], { type: 'friends:updated' })
      return reply.code(200).send({ message: 'Friend request rejected' })
    },
  )

  fastify.delete<DeleteFriendRequestRoute>(
    '/requests/:requestId/cancel',
    {
      onRequest: [fastify.authenticate],
      schema: DeleteFriendRequestSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const friendRequest = await findFriendshipById(
        fastify,
        request.params.requestId,
      )

      if (!friendRequest) {
        return reply.code(404).send({ error: 'Friend request not found' })
      }

      if (friendRequest.requesterId !== sessionUser.id) {
        return reply.code(403).send({ error: 'Only the sender can cancel this request' })
      }

      if (friendRequest.status !== 'PENDING') {
        return reply.code(409).send({ error: 'Friend request is no longer pending' })
      }

      await deleteFriendship(fastify, friendRequest.id)

      await createNotification(fastify, {
        recipientId: friendRequest.addresseeId,
        actorId: sessionUser.id,
        type: 'FRIEND_REQUEST_CANCELLED',
        resourceType: 'friendship',
        resourceId: friendRequest.id,
      })

      fastify.chatHub.send([friendRequest.requesterId, friendRequest.addresseeId], { type: 'friends:updated' })
      return reply.code(200).send({ message: 'Friend request cancelled' })
    },
  )

  fastify.delete<DeleteFriendshipRoute>(
    '/:friendshipId',
    {
      onRequest: [fastify.authenticate],
      schema: DeleteFriendshipSchema,
    },
    async (request, reply) => {
      const sessionUser = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      if (!sessionUser) {
        return reply.code(401).send({ error: 'Invalid session' })
      }

      const friendship = await findFriendshipById(
        fastify,
        request.params.friendshipId,
      )

      if (!friendship) {
        return reply.code(404).send({ error: 'Friendship not found' })
      }

      const belongsToUser = friendship.requesterId === sessionUser.id
        || friendship.addresseeId === sessionUser.id

      if (!belongsToUser) {
        return reply.code(403).send({ error: 'You cannot remove this friendship' })
      }

      if (friendship.status !== 'ACCEPTED') {
        return reply.code(409).send({ error: 'Friendship is not accepted' })
      }

      await deleteFriendship(fastify, friendship.id)

      const removedFriendId = friendship.requesterId === sessionUser.id
        ? friendship.addresseeId
        : friendship.requesterId

      await createNotification(fastify, {
        recipientId: removedFriendId,
        actorId: sessionUser.id,
        type: 'FRIEND_REMOVED',
        resourceType: 'friendship',
        resourceId: friendship.id,
      })

      fastify.chatHub.send([sessionUser.id, removedFriendId], { type: 'friends:updated' })
      return reply.code(200).send({ message: 'Friend removed' })
    },
  )
}

export default friendRoutes
