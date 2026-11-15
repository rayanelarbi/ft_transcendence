import { type FastifyPluginAsync } from 'fastify'
import { getSessionUser } from '../../service/auth.ts'
import {
  createFriendRequest,
  createPairKey,
  findFriendshipByPairKey,
  findFriendTarget,
  isUniqueConstraintViolation,
  listPendingFriendRequests,
} from '../../service/friends.ts'
import {
  CreateFriendRequestSchema,
  type CreateFriendRequestRoute,
  ListFriendRequestsSchema,
  type ListFriendRequestsRoute,
} from '../../schema/friends.ts'

const friendRoutes: FastifyPluginAsync = async (fastify) => {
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

      const pairKey = createPairKey(sessionUser.id, addresseeId)
      const existingFriendship = await findFriendshipByPairKey(fastify, pairKey)

      if (existingFriendship) {
        return reply.code(409).send({ error: 'A friendship or request already exists' })
      }

      try {
        const friendRequest = await createFriendRequest(
          fastify,
          sessionUser.id,
          addresseeId,
        )

        return reply.code(201).send({ request: friendRequest })
      } catch (error: unknown) {
        if (isUniqueConstraintViolation(error)) {
          return reply.code(409).send({ error: 'A friendship or request already exists' })
        }

        throw error
      }
    },
  )
}

export default friendRoutes
