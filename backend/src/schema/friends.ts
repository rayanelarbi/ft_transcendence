import type { FastifySchema, RouteGenericInterface } from 'fastify'
import {
  PublicUserSummarySchema,
  type PublicUserSummary,
} from './users.ts'

export type FriendRequestSummary = {
  id: number
  requesterId: number
  addresseeId: number
  status: 'PENDING' | 'ACCEPTED'
}

export type PendingFriendRequest = {
  id: number
  status: 'PENDING'
  createdAt: string
  user: PublicUserSummary
}

export interface ListFriendRequestsRoute extends RouteGenericInterface {
  Reply: {
    200: {
      incoming: PendingFriendRequest[]
      outgoing: PendingFriendRequest[]
    }
    401: { error: string }
  }
}

export interface CreateFriendRequestRoute extends RouteGenericInterface {
  Body: {
    addresseeId: number
  }
  Reply: {
    201: { request: FriendRequestSummary }
    400: { error: string }
    401: { error: string }
    404: { error: string }
    409: { error: string }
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

const PendingFriendRequestSchema = {
  type: 'object',
  required: ['id', 'status', 'createdAt', 'user'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer' },
    status: { type: 'string', enum: ['PENDING'] },
    createdAt: { type: 'string' },
    user: PublicUserSummarySchema,
  },
} as const

export const ListFriendRequestsSchema = {
  response: {
    200: {
      type: 'object',
      required: ['incoming', 'outgoing'],
      additionalProperties: false,
      properties: {
        incoming: {
          type: 'array',
          items: PendingFriendRequestSchema,
        },
        outgoing: {
          type: 'array',
          items: PendingFriendRequestSchema,
        },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const CreateFriendRequestSchema = {
  body: {
    type: 'object',
    required: ['addresseeId'],
    additionalProperties: false,
    properties: {
      addresseeId: {
        type: 'integer',
        minimum: 1,
      },
    },
  },
  response: {
    201: {
      type: 'object',
      required: ['request'],
      additionalProperties: false,
      properties: {
        request: {
          type: 'object',
          required: ['id', 'requesterId', 'addresseeId', 'status'],
          additionalProperties: false,
          properties: {
            id: { type: 'integer' },
            requesterId: { type: 'integer' },
            addresseeId: { type: 'integer' },
            status: { type: 'string', enum: ['PENDING', 'ACCEPTED'] },
          },
        },
      },
    },
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
    409: ErrorResponseSchema,
  },
} satisfies FastifySchema
