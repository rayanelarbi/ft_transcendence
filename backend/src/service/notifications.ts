import type { FastifyInstance } from 'fastify'
import type {
  NotificationItem,
  NotificationType,
} from '../schema/notifications.ts'
import { toPublicUserSummary } from './presence.ts'

type NotificationRecord = {
  id: number
  type: NotificationType
  resourceType: string | null
  resourceId: number | null
  isRead: boolean
  createdAt: { toString(): string }
  actor: Parameters<typeof toPublicUserSummary>[0] | null
}

export type CreateNotificationInput = {
  recipientId: number
  actorId?: number | null
  type: NotificationType
  resourceType?: string | null
  resourceId?: number | null
}

function toNotificationItem(notification: NotificationRecord): NotificationItem {
  return {
    id: notification.id,
    type: notification.type,
    resourceType: notification.resourceType,
    resourceId: notification.resourceId,
    isRead: notification.isRead,
    createdAt: notification.createdAt.toString(),
    actor: notification.actor
      ? toPublicUserSummary(notification.actor)
      : null,
  }
}

function notificationSelection(app: FastifyInstance, recipientId: number) {
  return app.prisma.orm.public.Notification
    .where({ recipientId })
    .select(
      'id',
      'type',
      'resourceType',
      'resourceId',
      'isRead',
      'createdAt',
    )
    .include('actor', (users) =>
      users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
    )
}

export async function createNotification(
  app: FastifyInstance,
  input: CreateNotificationInput,
) {
  return app.prisma.orm.public.Notification.create({
    recipientId: input.recipientId,
    actorId: input.actorId ?? null,
    type: input.type,
    resourceType: input.resourceType ?? null,
    resourceId: input.resourceId ?? null,
  })
}

export async function createNotifications(
  app: FastifyInstance,
  recipientIds: Iterable<number>,
  input: Omit<CreateNotificationInput, 'recipientId'>,
) {
  const uniqueRecipientIds = [...new Set(recipientIds)].filter(
    (recipientId) => recipientId !== input.actorId,
  )

  const results = await Promise.allSettled(
    uniqueRecipientIds.map((recipientId) =>
      createNotification(app, { ...input, recipientId }),
    ),
  )

  for (const result of results) {
    if (result.status === 'rejected') {
      console.error('Unable to create notification', result.reason)
    }
  }
}

export async function listNotifications(
  app: FastifyInstance,
  recipientId: number,
  page: number,
  limit: number,
): Promise<{ notifications: NotificationItem[]; total: number }> {
  const notifications = notificationSelection(app, recipientId)

  const [rows, totals] = await Promise.all([
    notifications
      .orderBy([
        (notification) => notification.createdAt.desc(),
        (notification) => notification.id.desc(),
      ])
      .offset((page - 1) * limit)
      .limit(limit)
      .all(),
    app.prisma.orm.public.Notification
      .where({ recipientId })
      .aggregate((aggregate) => ({ total: aggregate.count() })),
  ])

  return {
    notifications: rows.map(toNotificationItem),
    total: totals.total,
  }
}

export async function countUnreadNotifications(
  app: FastifyInstance,
  recipientId: number,
) {
  const result = await app.prisma.orm.public.Notification
    .where({ recipientId, isRead: false })
    .aggregate((aggregate) => ({ unreadCount: aggregate.count() }))

  return result.unreadCount
}

export async function markNotificationRead(
  app: FastifyInstance,
  recipientId: number,
  notificationId: number,
): Promise<NotificationItem | null> {
  const notification = await notificationSelection(app, recipientId)
    .where({ id: notificationId })
    .first()

  if (!notification) return null

  if (!notification.isRead) {
    await app.prisma.orm.public.Notification
      .where({ id: notificationId, recipientId })
      .update({ isRead: true })
  }

  return toNotificationItem({ ...notification, isRead: true })
}

export async function markAllNotificationsRead(
  app: FastifyInstance,
  recipientId: number,
) {
  const unreadNotifications = await app.prisma.orm.public.Notification
    .where({ recipientId, isRead: false })
    .select('id')
    .all()

  if (unreadNotifications.length === 0) return 0

  await app.prisma.transaction(async (tx) => {
    for (const notification of unreadNotifications) {
      await tx.orm.public.Notification
        .where({ id: notification.id, recipientId })
        .update({ isRead: true })
    }
  })

  return unreadNotifications.length
}
