import type { FastifySchema, RouteGenericInterface } from 'fastify'
import type { AdminUserChanges, UserRole } from '../service/admin.ts'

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

export interface UpdateUserRoute extends RouteGenericInterface {
  Params: { userId: number }
  Body: AdminUserChanges
}

// Only the fields sent are changed. Same username rules as PATCH /users/me.
// The email cannot be changed here for now (additionalProperties refuses it).
export const UpdateUserSchema = {
  params: userIdParams,
  body: {
    type: 'object',
    additionalProperties: false,
    minProperties: 1,
    properties: {
      username: { type: 'string', minLength: 3, maxLength: 30, pattern: '^[A-Za-z0-9_-]+$' },
      firstName: { type: 'string', maxLength: 50 },
      lastName: { type: 'string', maxLength: 50 },
      resetAvatar: { type: 'boolean' },
    },
  },
} satisfies FastifySchema
