import type { FastifySchema, RouteGenericInterface } from 'fastify'
import type { UserRole } from '../service/admin.ts'

const userIdParams = {
  type: 'object',
  required: ['userId'],
  additionalProperties: false,
  properties: {
    userId: { type: 'integer', minimum: 1 },
  },
} as const

export interface ListUsersRoute extends RouteGenericInterface {
  Querystring: { q?: string; page: number; limit: number }
}

export const ListUsersSchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: {
      q: { type: 'string', maxLength: 100 },
      page: { type: 'integer', minimum: 1, maximum: 10000, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    },
  },
} satisfies FastifySchema

export interface UserIdRoute extends RouteGenericInterface {
  Params: { userId: number }
}

export const UserIdSchema = {
  params: userIdParams,
} satisfies FastifySchema

export interface SetRoleRoute extends RouteGenericInterface {
  Params: { userId: number }
  Body: { role: UserRole }
}

export const SetRoleSchema = {
  params: userIdParams,
  body: {
    type: 'object',
    required: ['role'],
    additionalProperties: false,
    properties: {
      role: { type: 'string', enum: ['USER', 'ADMIN'] },
    },
  },
} satisfies FastifySchema
