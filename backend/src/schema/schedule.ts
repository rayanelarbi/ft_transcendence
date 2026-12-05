import type { FastifySchema, RouteGenericInterface } from 'fastify'
import {
  EVENT_DESCRIPTION_MAX,
  EVENT_TITLE_MAX,
  SCHEDULE_TITLE_MAX,
  type Visibility,
} from '../service/schedule.ts'

// Request bodies and parameters of /schedules. Times are ISO instants
// ("2026-12-05T09:00:00Z"), checked by the routes.

const visibility = { type: 'string', enum: ['PRIVATE', 'PUBLIC'] } as const
const id = { type: 'integer', minimum: 1 } as const
const instant = { type: 'string', minLength: 1, maxLength: 64 } as const

const scheduleParams = {
  type: 'object',
  required: ['scheduleId'],
  properties: { scheduleId: id },
} as const

const eventParams = {
  type: 'object',
  required: ['eventId'],
  properties: { eventId: id },
} as const

type ScheduleParams = { scheduleId: number }
type EventParams = { eventId: number }

export interface CreateScheduleRoute extends RouteGenericInterface {
  Body: { title: string; visibility?: Visibility }
}

export const CreateScheduleSchema = {
  body: {
    type: 'object',
    required: ['title'],
    additionalProperties: false,
    properties: {
      title: { type: 'string', minLength: 1, maxLength: SCHEDULE_TITLE_MAX },
      visibility,
    },
  },
} satisfies FastifySchema

export interface GetScheduleRoute extends RouteGenericInterface {
  Params: ScheduleParams
  // The period of the events; by default the 6 weeks from a week ago
  Querystring: { from?: string; to?: string }
}

export const GetScheduleSchema = {
  params: scheduleParams,
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: { from: instant, to: instant },
  },
} satisfies FastifySchema

export interface UpdateScheduleRoute extends RouteGenericInterface {
  Params: ScheduleParams
  Body: { title?: string; visibility?: Visibility }
}

export const UpdateScheduleSchema = {
  params: scheduleParams,
  body: {
    type: 'object',
    minProperties: 1,
    additionalProperties: false,
    properties: {
      title: { type: 'string', minLength: 1, maxLength: SCHEDULE_TITLE_MAX },
      visibility,
    },
  },
} satisfies FastifySchema

export interface ScheduleIdRoute extends RouteGenericInterface {
  Params: ScheduleParams
}

export const ScheduleIdSchema = { params: scheduleParams } satisfies FastifySchema

export interface SetMemberRoute extends RouteGenericInterface {
  Params: ScheduleParams
  Body: { username: string; canEdit?: boolean }
}

export const SetMemberSchema = {
  params: scheduleParams,
  body: {
    type: 'object',
    required: ['username'],
    additionalProperties: false,
    properties: {
      username: { type: 'string', minLength: 1, maxLength: 64 },
      canEdit: { type: 'boolean' },
    },
  },
} satisfies FastifySchema

export interface RemoveMemberRoute extends RouteGenericInterface {
  Params: ScheduleParams & { userId: number }
}

export const RemoveMemberSchema = {
  params: {
    type: 'object',
    required: ['scheduleId', 'userId'],
    properties: { scheduleId: id, userId: id },
  },
} satisfies FastifySchema

type EventBody = {
  title: string
  description?: string | null
  startsAt: string
  endsAt: string
  allDay?: boolean
  visibility?: Visibility
}

const eventProperties = {
  title: { type: 'string', minLength: 1, maxLength: EVENT_TITLE_MAX },
  description: { type: ['string', 'null'], maxLength: EVENT_DESCRIPTION_MAX },
  startsAt: instant,
  endsAt: instant,
  allDay: { type: 'boolean' },
  visibility,
} as const

export interface CreateEventRoute extends RouteGenericInterface {
  Params: ScheduleParams
  Body: EventBody
}

export const CreateEventSchema = {
  params: scheduleParams,
  body: {
    type: 'object',
    required: ['title', 'startsAt', 'endsAt'],
    additionalProperties: false,
    properties: eventProperties,
  },
} satisfies FastifySchema

export interface UpdateEventRoute extends RouteGenericInterface {
  Params: EventParams
  Body: Partial<EventBody>
}

export const UpdateEventSchema = {
  params: eventParams,
  body: {
    type: 'object',
    minProperties: 1,
    additionalProperties: false,
    properties: eventProperties,
  },
} satisfies FastifySchema

export interface EventIdRoute extends RouteGenericInterface {
  Params: EventParams
}

export const EventIdSchema = { params: eventParams } satisfies FastifySchema
