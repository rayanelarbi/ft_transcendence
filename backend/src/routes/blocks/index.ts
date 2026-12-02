import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import { findFriendTarget, isUniqueConstraintViolation } from '../../service/friends.ts'
import {
  blockUser,
  findBlock,
  listBlockedUsers,
  unblockUser,
} from '../../service/blocks.ts'
import { notifyBlockChanged } from '../../service/chatNotify.ts'
import {
  CreateBlockSchema,
  type CreateBlockRoute,
  DeleteBlockSchema,
  type DeleteBlockRoute,
  ListBlocksSchema,
  type ListBlocksRoute,
} from '../../schema/blocks.ts'

const blockRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<ListBlocksRoute>(
    '/',
    {
      onRequest: [fastify.authenticate],
      schema: ListBlocksSchema,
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

      const blocks = await listBlockedUsers(fastify, sessionUser.id)
      return reply.code(200).send({ blocks })
    },
  )

  fastify.post<CreateBlockRoute>(
    '/',
    {
      onRequest: [fastify.authenticate],
      schema: CreateBlockSchema,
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

      const { userId } = request.body

      if (userId === sessionUser.id) {
        return reply.code(400).send({ error: 'You cannot block yourself' })
      }

      if (!await findFriendTarget(fastify, userId)) {
        return reply.code(404).send({ error: 'User not found' })
      }

      if (await findBlock(fastify, sessionUser.id, userId)) {
        return reply.code(409).send({ error: 'User already blocked' })
      }

      try {
        await blockUser(fastify, sessionUser.id, userId)
      } catch (error: unknown) {
        if (isUniqueConstraintViolation(error)) {
          return reply.code(409).send({ error: 'User already blocked' })
        }

        throw error
      }

      await notifyBlockChanged(fastify, sessionUser.id, userId)
      return reply.code(201).send({ message: 'User blocked' })
    },
  )

  fastify.delete<DeleteBlockRoute>(
    '/:userId',
    {
      onRequest: [fastify.authenticate],
      schema: DeleteBlockSchema,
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

      const { userId } = request.params
      const removed = await unblockUser(fastify, sessionUser.id, userId)

      if (!removed) {
        return reply.code(404).send({ error: 'User is not blocked' })
      }

      await notifyBlockChanged(fastify, sessionUser.id, userId)
      return reply.code(200).send({ message: 'User unblocked' })
    },
  )
}

export default blockRoutes
