import type { FastifySchema, RouteGenericInterface } from 'fastify'
import {
  PublicUserSummarySchema,
  type PublicUserSummary,
} from './users.ts'

export const NotificationTypes = [
  'FRIEND_REQUEST_RECEIVED',
  'FRIEND_REQUEST_ACCEPTED',
  'FRIEND_REQUEST_REJECTED',
  'FRIEND_REQUEST_CANCELLED',
  'FRIEND_REMOVED',
  'CHAT_MESSAGE_RECEIVED',
  'PROFILE_UPDATED',
  'TASK_CREATED',
  'TASK_UPDATED',
  'TASK_DUE_DATE_UPDATED',
  'TASK_REORDERED',
  'TASK_DELETED',
  'LIST_RENAMED',
  'LIST_DELETED',
  'LIST_SEND',
  'LIST_PERMS_UPDATED',
  'TASK_MEMBER_ADDED',
  'SCHEDULE_UPDATED',
  'SCHEDULE_DELETED',
  'SCHEDULE_MEMBER_ADDED',
  'SCHEDULE_MEMBER_REMOVED',
  'SCHEDULE_EVENT_CREATED',
  'SCHEDULE_EVENT_UPDATED',
  'SCHEDULE_EVENT_DELETED',
  'CHAT_MEMBER_ADDED',
  'CHAT_CONVERSATION_CREATED',
  'CHAT_GROUP_CREATED',
  'CHAT_GROUP_RENAMED',
  'CHAT_MEMBER_LEFT',
  'CHAT_MEMBER_DELETED',
  'CHAT_ADMIN_GRANTED',
  'CHAT_ADMIN_REVOKED',
  'CHAT_GROUP_DELETED',
  'CHAT_CONV_DELETED',
] as const

export type NotificationType = (typeof NotificationTypes)[number]

export type NotificationItem = {
  id: number
  type: NotificationType
  resourceType: string | null
  resourceId: number | null
  isRead: boolean
  createdAt: string
  actor: PublicUserSummary | null
}

type NotificationPagination = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ListNotificationsRoute extends RouteGenericInterface {
  Querystring: {
    page?: number
    limit?: number
  }
  Reply: {
    200: {
      notifications: NotificationItem[]
      pagination: NotificationPagination
    }
    401: { error: string }
  }
}

export interface GetUnreadNotificationCountRoute extends RouteGenericInterface {
  Reply: {
    200: { unreadCount: number }
    401: { error: string }
  }
}

export interface MarkNotificationReadRoute extends RouteGenericInterface {
  Params: {
    notificationId: number
  }
  Reply: {
    200: { notification: NotificationItem }
    401: { error: string }
    404: { error: string }
  }
}

export interface MarkAllNotificationsReadRoute extends RouteGenericInterface {
  Reply: {
    200: { updatedCount: number }
    401: { error: string }
  }
}

const ErrorResponseSchema = {
  type: 'object',
  required: ['error'],
  additionalProperties: false,
  properties: {
    error: { type: 'string' },
  },
} as const

const NotificationItemSchema = {
  type: 'object',
  required: [
    'id',
    'type',
    'resourceType',
    'resourceId',
    'isRead',
    'createdAt',
    'actor',
  ],
  additionalProperties: false,
  properties: {
    id: { type: 'integer' },
    type: { type: 'string', enum: NotificationTypes },
    resourceType: { type: ['string', 'null'] },
    resourceId: { type: ['integer', 'null'] },
    isRead: { type: 'boolean' },
    createdAt: { type: 'string' },
    actor: {
      anyOf: [PublicUserSummarySchema, { type: 'null' }],
    },
  },
} as const

export const ListNotificationsSchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: {
      page: {
        type: 'integer',
        minimum: 1,
        maximum: 1000,
        default: 1,
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 50,
        default: 20,
      },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['notifications', 'pagination'],
      additionalProperties: false,
      properties: {
        notifications: {
          type: 'array',
          items: NotificationItemSchema,
        },
        pagination: {
          type: 'object',
          required: ['page', 'limit', 'total', 'totalPages'],
          additionalProperties: false,
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const GetUnreadNotificationCountSchema = {
  response: {
    200: {
      type: 'object',
      required: ['unreadCount'],
      additionalProperties: false,
      properties: {
        unreadCount: { type: 'integer' },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const MarkNotificationReadSchema = {
  params: {
    type: 'object',
    required: ['notificationId'],
    additionalProperties: false,
    properties: {
      notificationId: {
        type: 'integer',
        minimum: 1,
      },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['notification'],
      additionalProperties: false,
      properties: {
        notification: NotificationItemSchema,
      },
    },
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const MarkAllNotificationsReadSchema = {
  response: {
    200: {
      type: 'object',
      required: ['updatedCount'],
      additionalProperties: false,
      properties: {
        updatedCount: { type: 'integer' },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema
