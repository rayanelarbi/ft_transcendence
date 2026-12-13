import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import {
  findUserByUsername,
  getPublicUserProfile,
  searchUsers,
  updateAvatar,
  updateUsername,
} from '../../service/users.ts'
import {
  GetPublicUserProfileSchema,
  type GetPublicUserProfileRoute,
  SearchUsersSchema,
  type SearchUsersRoute,
  UpdateUsernameSchema,
  type UpdateUsernameRoute,
} from '../../schema/users.ts'
import {
  deleteCustomAvatar,
  DEFAULT_AVATAR_URL,
  detectAvatarExtension,
  saveAvatar,
} from '../../service/avatar.ts'
import { touchUserPresence } from '../../service/presence.ts'
import { recordOnlineMinute } from '../../service/analytics.ts'
import {
  createPairKey,
  findFriendshipByPairKey,
  isUniqueConstraintViolation,
} from '../../service/friends.ts'
import { getIntraStats } from '../../service/intraStats.ts'
import { notifyFriendsOfProfileUpdate } from '../../service/profileNotifications.ts'

const userRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<SearchUsersRoute>(
    '/search',
    {
      onRequest: [fastify.authenticate],
      schema: SearchUsersSchema,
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

      const page = request.query.page ?? 1
      const limit = request.query.limit ?? 12
      const { users, total } = await searchUsers(
        fastify,
        sessionUser.id,
        request.query.q,
        page,
        limit,
      )

      return {
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      }
    },
  )

  fastify.get(
    '/me',
    {
      onRequest: [fastify.authenticate],
    },
    async (request, reply) => {
      const user = await getSessionUser(fastify, request.user.id, request.user.sessionToken)

      if (!user) {
        reply.code(401).send({ error: 'Invalid session' })
        return
      }

      return { user }
    },
  )

  fastify.get(
    '/me/42-stats',
    {
      onRequest: [fastify.authenticate],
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

      return { stats: await getIntraStats(fastify, sessionUser.id) }
    },
  )

  fastify.post(
    '/me/presence',
    {
      onRequest: [fastify.authenticate],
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

      await recordOnlineMinute(fastify, sessionUser.id)
      await touchUserPresence(fastify, sessionUser.id)
      return reply.code(204).send()
    },
  )

  fastify.get<GetPublicUserProfileRoute>(
    '/:userId',
    {
      onRequest: [fastify.authenticate],
      schema: GetPublicUserProfileSchema,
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

      const user = await getPublicUserProfile(fastify, request.params.userId)

      if (!user) {
        return reply.code(404).send({ error: 'User not found' })
      }

      if (user.id === sessionUser.id) {
        return {
          user,
          relationship: {
            status: 'SELF',
            friendshipId: null,
          },
        }
      }

      const friendship = await findFriendshipByPairKey(
        fastify,
        createPairKey(sessionUser.id, user.id),
      )

      if (!friendship) {
        return {
          user,
          relationship: {
            status: 'NONE',
            friendshipId: null,
          },
        }
      }

      const status = friendship.status === 'ACCEPTED'
        ? 'FRIENDS'
        : friendship.requesterId === sessionUser.id
          ? 'OUTGOING_PENDING'
          : 'INCOMING_PENDING'

      return {
        user,
        relationship: {
          status,
          friendshipId: friendship.id,
        },
      }
    },
  )

  fastify.patch<UpdateUsernameRoute>(
    '/me',
    {
      onRequest: [fastify.authenticate],
      schema: UpdateUsernameSchema,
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

      const { username } = request.body
      const existingUser = await findUserByUsername(fastify, username)

      if (existingUser && existingUser.id !== sessionUser.id) {
        return reply.code(200).send({ status: 'username_taken' })
      }

      try {
        await updateUsername(fastify, sessionUser.id, username)
      } catch (error) {
        if (isUniqueConstraintViolation(error))
          return reply.code(200).send({ status: 'username_taken' })
        throw error
      }
      await notifyFriendsOfProfileUpdate(fastify, sessionUser.id)

      const user = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      return { user }
    },
  )

  fastify.patch(
    '/me/avatar',
    {
      onRequest: [fastify.authenticate],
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

      let avatarFile

      try {
        avatarFile = await request.file()
      } catch (error: unknown) {
        if (error instanceof fastify.multipartErrors.RequestFileTooLargeError) {
          return reply.code(413).send({ error: 'Avatar exceeds the 2 MB limit' })
        }
        throw error
      }

      if (!avatarFile || avatarFile.fieldname !== 'avatar') {
        return reply.code(400).send({ error: 'Missing avatar file' })
      }

      let buffer: Buffer

      try {
        buffer = await avatarFile.toBuffer()
      } catch (error: unknown) {
        if (error instanceof fastify.multipartErrors.RequestFileTooLargeError) {
          return reply.code(413).send({ error: 'Avatar exceeds the 2 MB limit' })
        }
        throw error
      }

      const extension = detectAvatarExtension(buffer)

      if (!extension) {
        return reply.code(415).send({ error: 'Avatar must be a PNG, JPEG or WebP image' })
      }

      const avatar = await saveAvatar(sessionUser.id, buffer, extension)

      try {
        await updateAvatar(fastify, sessionUser.id, avatar)
      } catch (error: unknown) {
        await deleteCustomAvatar(avatar)
        throw error
      }

      await deleteCustomAvatar(sessionUser.avatar)
      await notifyFriendsOfProfileUpdate(fastify, sessionUser.id)

      const user = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      return { user }
    },
  )

  fastify.delete(
    '/me/avatar',
    {
      onRequest: [fastify.authenticate],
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

      await updateAvatar(fastify, sessionUser.id, DEFAULT_AVATAR_URL)
      await deleteCustomAvatar(sessionUser.avatar)
      await notifyFriendsOfProfileUpdate(fastify, sessionUser.id)

      const user = await getSessionUser(
        fastify,
        request.user.id,
        request.user.sessionToken,
      )

      return { user }
    },
  )
}

export default userRoutes
