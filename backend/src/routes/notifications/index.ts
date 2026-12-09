import type { FastifyPluginAsync } from 'fastify'
import {
  GetUnreadNotificationCountSchema,
  type GetUnreadNotificationCountRoute,
  ListNotificationsSchema,
  type ListNotificationsRoute,
  MarkAllNotificationsReadSchema,
  type MarkAllNotificationsReadRoute,
  MarkNotificationReadSchema,
  type MarkNotificationReadRoute,
} from '../../schema/notifications.ts'
import { getSessionUser } from '../../service/auth.ts'
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../service/notifications.ts'

const notificationRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<ListNotificationsRoute>(
    '/',
    {
      onRequest: [fastify.authenticate],
      schema: ListNotificationsSchema,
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
      const limit = request.query.limit ?? 20
      const result = await listNotifications(
        fastify,
        sessionUser.id,
        page,
        limit,
      )

      return reply.code(200).send({
        notifications: result.notifications,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      })
    },
  )

  fastify.get<GetUnreadNotificationCountRoute>(
    '/unread-count',
    {
      onRequest: [fastify.authenticate],
      schema: GetUnreadNotificationCountSchema,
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

      const unreadCount = await countUnreadNotifications(
        fastify,
        sessionUser.id,
      )

      return reply.code(200).send({ unreadCount })
    },
  )

  fastify.patch<MarkNotificationReadRoute>(
    '/:notificationId/read',
    {
      onRequest: [fastify.authenticate],
      schema: MarkNotificationReadSchema,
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

      const notification = await markNotificationRead(
        fastify,
        sessionUser.id,
        request.params.notificationId,
      )

      if (!notification) {
        return reply.code(404).send({ error: 'Notification not found' })
      }

      return reply.code(200).send({ notification })
    },
  )

  fastify.patch<MarkAllNotificationsReadRoute>(
    '/read-all',
    {
      onRequest: [fastify.authenticate],
      schema: MarkAllNotificationsReadSchema,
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

      const updatedCount = await markAllNotificationsRead(
        fastify,
        sessionUser.id,
      )

      return reply.code(200).send({ updatedCount })
    },
  )
}

export default notificationRoutes
