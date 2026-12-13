import type { FastifyInstance } from 'fastify'
import type { NotificationType } from '../schema/notifications.ts'
import { createNotifications } from './notifications.ts'

export async function getScheduleNotificationRecipientIds(
  app: FastifyInstance,
  scheduleId: number,
) {
  try {
    const [schedule, members] = await Promise.all([
      app.prisma.orm.public.Schedule
        .select('ownerId')
        .where({ id: scheduleId })
        .first(),
      app.prisma.orm.public.ScheduleMember
        .select('userId')
        .where({ scheduleId })
        .all(),
    ])

    if (!schedule) return []
    return [schedule.ownerId, ...members.map((member) => member.userId)]
  } catch (error: unknown) {
    console.error('Unable to resolve schedule notification recipients', error)
    return []
  }
}

export async function getScheduleEventNotificationContext(
  app: FastifyInstance,
  eventId: number,
) {
  try {
    const event = await app.prisma.orm.public.ScheduleEvent
      .select('scheduleId')
      .where({ id: eventId })
      .first()

    if (!event) return null
    return {
      scheduleId: event.scheduleId,
      recipientIds: await getScheduleNotificationRecipientIds(app, event.scheduleId),
    }
  } catch (error: unknown) {
    console.error('Unable to resolve schedule event notification context', error)
    return null
  }
}

export async function notifyScheduleParticipants(
  app: FastifyInstance,
  scheduleId: number,
  actorId: number,
  type: NotificationType,
  resourceType: 'schedule' | 'scheduleEvent',
  resourceId: number,
  recipientIds?: Iterable<number>,
) {
  const recipients = recipientIds
    ?? await getScheduleNotificationRecipientIds(app, scheduleId)

  await createNotifications(app, recipients, {
    actorId,
    type,
    resourceType,
    resourceId,
  })
}

export async function notifyScheduleMemberAdded(
  app: FastifyInstance,
  scheduleId: number,
  actorId: number,
  addedUserId: number,
) {
  await createNotifications(app, [addedUserId], {
    actorId,
    type: 'SCHEDULE_MEMBER_ADDED',
    resourceType: 'schedule',
    resourceId: scheduleId,
  })
}

export async function notifyScheduleMemberRemoved(
  app: FastifyInstance,
  scheduleId: number,
  actorId: number,
  removedUserId: number,
) {
  if (actorId === removedUserId) return

  await createNotifications(app, [removedUserId], {
    actorId,
    type: 'SCHEDULE_MEMBER_REMOVED',
    resourceType: 'schedule',
    resourceId: scheduleId,
  })
}
