import type { FastifySchema, RouteGenericInterface } from 'fastify'
import {
  PublicUserSummarySchema,
  type PublicUserSummary,
} from './users.ts'

export type BlockedUser = {
  blockedAt: string
  user: PublicUserSummary
}

export interface ListBlocksRoute extends RouteGenericInterface {
  Reply: {
    200: { blocks: BlockedUser[] }
    401: { error: string }
  }
}

export interface CreateBlockRoute extends RouteGenericInterface {
  Body: {
    userId: number
  }
  Reply: {
    201: { message: string }
    400: { error: string }
    401: { error: string }
    404: { error: string }
    409: { error: string }
  }
}

export interface DeleteBlockRoute extends RouteGenericInterface {
  Params: {
    userId: number
  }
  Reply: {
    200: { message: string }
    401: { error: string }
    404: { error: string }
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

const MessageResponseSchema = {
  type: 'object',
  required: ['message'],
  additionalProperties: false,
  properties: {
    message: { type: 'string' },
  },
} as const

const BlockedUserSchema = {
  type: 'object',
  required: ['blockedAt', 'user'],
  additionalProperties: false,
  properties: {
    blockedAt: { type: 'string' },
    user: PublicUserSummarySchema,
  },
} as const

export const ListBlocksSchema = {
  response: {
    200: {
      type: 'object',
      required: ['blocks'],
      additionalProperties: false,
      properties: {
        blocks: {
          type: 'array',
          items: BlockedUserSchema,
        },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const CreateBlockSchema = {
  body: {
    type: 'object',
    required: ['userId'],
    additionalProperties: false,
    properties: {
      userId: { type: 'integer', minimum: 1 },
    },
  },
  response: {
    201: MessageResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
    409: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const DeleteBlockSchema = {
  params: {
    type: 'object',
    required: ['userId'],
    additionalProperties: false,
    properties: {
      userId: { type: 'integer', minimum: 1 },
    },
  },
  response: {
    200: MessageResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema
