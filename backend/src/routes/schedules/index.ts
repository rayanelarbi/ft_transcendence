import { type FastifyPluginAsync, type FastifyReply } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import { getSessionUser } from '../../service/auth.ts'
import {
  createEvent,
  createSchedule,
  deleteEvent,
  deleteSchedule,
  getScheduleDetail,
  listSchedules,
  parseInstant,
  removeMember,
  setMember,
  updateEvent,
  updateSchedule,
  validRange,
  type EventInput,
  type ScheduleRefusal,
} from '../../service/schedule.ts'
import {
  CreateEventSchema,
  CreateScheduleSchema,
  EventIdSchema,
  GetScheduleSchema,
  RemoveMemberSchema,
  ScheduleIdSchema,
  SetMemberSchema,
  UpdateEventSchema,
  UpdateScheduleSchema,
  type CreateEventRoute,
  type CreateScheduleRoute,
  type EventIdRoute,
  type GetScheduleRoute,
  type RemoveMemberRoute,
  type ScheduleIdRoute,
  type SetMemberRoute,
  type UpdateEventRoute,
  type UpdateScheduleRoute,
} from '../../schema/schedule.ts'
import {
  getScheduleEventNotificationContext,
  getScheduleNotificationRecipientIds,
  notifyScheduleMemberAdded,
  notifyScheduleMemberRemoved,
  notifyScheduleParticipants,
} from '../../service/scheduleNotifications.ts'

const NOT_FOUND = 'Schedule not found'
const DAY_MS = 24 * 60 * 60 * 1000

// A schedule the user cannot see is "not found", like a conversation they are not in
function sendRefusal(reply: FastifyReply, reason: ScheduleRefusal) {
  switch (reason) {
    case 'forbidden':
      return reply.code(403).send({ error: 'You are not allowed to do this on this schedule' })
    case 'invalid':
      return reply.code(400).send({ error: 'Invalid request' })
    case 'user_not_found':
      return reply.code(404).send({ error: 'User not found' })
    case 'blocked':
      return reply.code(403).send({ error: 'You cannot add this user' })
    default:
      return reply.code(404).send({ error: NOT_FOUND })
  }
}

// Leaves out the fields the client did not send
function defined<T extends object>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined),
  ) as Partial<T>
}

// /schedules: shared schedules, their members and events. Changes are told to
// the viewers of a schedule on the planner socket (schedule:updated).
const scheduleRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('onRequest', fastify.authenticate)
  fastify.addHook('preHandler', async (request, reply) => {
    const sessionUser = await getSessionUser(fastify, request.user.id, request.user.sessionToken)
    if (!sessionUser) return reply.code(401).send({ error: 'Invalid session' })
  })

  fastify.get('/', async (request, reply) => {
    const schedules = await listSchedules(fastify, request.user.id)
    return reply.code(200).send({ schedules })
  })

  fastify.post<CreateScheduleRoute>(
    '/',
    { schema: CreateScheduleSchema },
    async (request, reply) => {
      const title = request.body.title.trim()
      if (!title) return reply.code(400).send({ error: 'The title is empty' })

      const schedule = await createSchedule(
        fastify,
        request.user.id,
        title,
        request.body.visibility ?? 'PRIVATE',
      )
      return reply.code(201).send({
        schedule: { id: schedule.id, title: schedule.title, visibility: schedule.visibility },
      })
    },
  )

  fastify.get<GetScheduleRoute>(
    '/:scheduleId',
    { schema: GetScheduleSchema },
    async (request, reply) => {
      const now = Temporal.Now.instant()
      const from =
        request.query.from === undefined
          ? now.subtract({ milliseconds: 7 * DAY_MS })
          : parseInstant(request.query.from)
      const to =
        request.query.to === undefined
          ? (from ?? now).add({ milliseconds: 42 * DAY_MS })
          : parseInstant(request.query.to)
      if (!from || !to || !validRange(from, to))
        return reply.code(400).send({ error: 'Invalid period' })

      const schedule = await getScheduleDetail(
        fastify,
        request.params.scheduleId,
        request.user.id,
        from,
        to,
      )
      if (!schedule) return reply.code(404).send({ error: NOT_FOUND })
      return reply.code(200).send({ schedule })
    },
  )

  fastify.patch<UpdateScheduleRoute>(
    '/:scheduleId',
    { schema: UpdateScheduleSchema },
    async (request, reply) => {
      const title = request.body.title?.trim()
      if (title === '') return reply.code(400).send({ error: 'The title is empty' })

      const result = await updateSchedule(
        fastify,
        request.user.id,
        request.params.scheduleId,
        defined({ title, visibility: request.body.visibility }),
      )
      if (!result.ok) return sendRefusal(reply, result.reason)

      const { id, title: newTitle, visibility } = result.value
      await notifyScheduleParticipants(
        fastify,
        id,
        request.user.id,
        'SCHEDULE_UPDATED',
        'schedule',
        id,
      )
      return reply.code(200).send({ schedule: { id, title: newTitle, visibility } })
    },
  )

  fastify.delete<ScheduleIdRoute>(
    '/:scheduleId',
    { schema: ScheduleIdSchema },
    async (request, reply) => {
      const recipientIds = await getScheduleNotificationRecipientIds(
        fastify,
        request.params.scheduleId,
      )
      const result = await deleteSchedule(fastify, request.user.id, request.params.scheduleId)
      if (!result.ok) return sendRefusal(reply, result.reason)
      await notifyScheduleParticipants(
        fastify,
        request.params.scheduleId,
        request.user.id,
        'SCHEDULE_DELETED',
        'schedule',
        request.params.scheduleId,
        recipientIds,
      )
      return reply.code(200).send(result.value)
    },
  )

  // Adds a member, or changes whether they can edit
  fastify.post<SetMemberRoute>(
    '/:scheduleId/members',
    { schema: SetMemberSchema },
    async (request, reply) => {
      const result = await setMember(
        fastify,
        request.user.id,
        request.params.scheduleId,
        request.body.username.trim(),
        request.body.canEdit ?? false,
      )
      if (!result.ok) return sendRefusal(reply, result.reason)
      const { member, wasAdded } = result.value
      if (wasAdded) {
        await notifyScheduleMemberAdded(
          fastify,
          request.params.scheduleId,
          request.user.id,
          member.userId,
        )
      } else {
        await notifyScheduleParticipants(
          fastify,
          request.params.scheduleId,
          request.user.id,
          'SCHEDULE_UPDATED',
          'schedule',
          request.params.scheduleId,
        )
      }
      return reply.code(200).send({ member })
    },
  )

  // The owner removes a member, or a member leaves (their own id)
  fastify.delete<RemoveMemberRoute>(
    '/:scheduleId/members/:userId',
    { schema: RemoveMemberSchema },
    async (request, reply) => {
      const result = await removeMember(
        fastify,
        request.user.id,
        request.params.scheduleId,
        request.params.userId,
      )
      if (!result.ok) return sendRefusal(reply, result.reason)
      await notifyScheduleMemberRemoved(
        fastify,
        request.params.scheduleId,
        request.user.id,
        result.value.userId,
      )
      return reply.code(200).send(result.value)
    },
  )

  fastify.post<CreateEventRoute>(
    '/:scheduleId/events',
    { schema: CreateEventSchema },
    async (request, reply) => {
      const { body } = request
      const startsAt = parseInstant(body.startsAt)
      const endsAt = parseInstant(body.endsAt)
      const title = body.title.trim()
      if (!startsAt || !endsAt || !title) return reply.code(400).send({ error: 'Invalid event' })

      const result = await createEvent(fastify, request.user.id, request.params.scheduleId, {
        title,
        description: body.description?.trim() || null,
        startsAt,
        endsAt,
        allDay: body.allDay ?? false,
        visibility: body.visibility ?? 'PUBLIC',
      })
      if (!result.ok) return sendRefusal(reply, result.reason)
      await notifyScheduleParticipants(
        fastify,
        request.params.scheduleId,
        request.user.id,
        'SCHEDULE_EVENT_CREATED',
        'scheduleEvent',
        result.value.id,
      )
      return reply.code(201).send({ event: result.value })
    },
  )

  fastify.patch<UpdateEventRoute>(
    '/events/:eventId',
    { schema: UpdateEventSchema },
    async (request, reply) => {
      const { body } = request
      const startsAt = body.startsAt === undefined ? undefined : parseInstant(body.startsAt)
      const endsAt = body.endsAt === undefined ? undefined : parseInstant(body.endsAt)
      const title = body.title?.trim()
      if (startsAt === null || endsAt === null || title === '')
        return reply.code(400).send({ error: 'Invalid event' })

      const changes: Partial<EventInput> = defined({
        title,
        description: body.description === undefined ? undefined : body.description?.trim() || null,
        startsAt,
        endsAt,
        allDay: body.allDay,
        visibility: body.visibility,
      })
      const result = await updateEvent(fastify, request.user.id, request.params.eventId, changes)
      if (!result.ok) return sendRefusal(reply, result.reason)
      await notifyScheduleParticipants(
        fastify,
        result.value.scheduleId,
        request.user.id,
        'SCHEDULE_EVENT_UPDATED',
        'scheduleEvent',
        result.value.id,
      )
      return reply.code(200).send({ event: result.value })
    },
  )

  fastify.delete<EventIdRoute>(
    '/events/:eventId',
    { schema: EventIdSchema },
    async (request, reply) => {
      const context = await getScheduleEventNotificationContext(fastify, request.params.eventId)
      const result = await deleteEvent(fastify, request.user.id, request.params.eventId)
      if (!result.ok) return sendRefusal(reply, result.reason)
      if (context) {
        await notifyScheduleParticipants(
          fastify,
          context.scheduleId,
          request.user.id,
          'SCHEDULE_EVENT_DELETED',
          'scheduleEvent',
          request.params.eventId,
          context.recipientIds,
        )
      }
      return reply.code(200).send(result.value)
    },
  )
}

export default scheduleRoutes
