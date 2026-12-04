import type { FastifySchema, RouteGenericInterface } from 'fastify'

export type PublicUserSummary = {
  id: number
  username: string
  login42: string | null
  avatar: string
  isOnline: boolean
}

export type SearchUsersResponse = {
  users: PublicUserSummary[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export type PublicUserProfile = PublicUserSummary & {
  firstName: string | null
  lastName: string | null
}

export type UserRelationshipStatus =
  | 'SELF'
  | 'NONE'
  | 'OUTGOING_PENDING'
  | 'INCOMING_PENDING'
  | 'FRIENDS'

export interface GetPublicUserProfileRoute extends RouteGenericInterface {
  Params: {
    userId: number
  }
  Reply: {
    200: {
      user: PublicUserProfile
      relationship: {
        status: UserRelationshipStatus
        friendshipId: number | null
      }
    }
    401: { error: string }
    404: { error: string }
  }
}

export const PublicUserSummarySchema = {
  type: 'object',
  required: ['id', 'username', 'login42', 'avatar', 'isOnline'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer' },
    username: { type: 'string' },
    login42: { type: ['string', 'null'] },
    avatar: { type: 'string' },
    isOnline: { type: 'boolean' },
  },
} as const

const ErrorResponseSchema = {
  type: 'object',
  required: ['error'],
  additionalProperties: false,
  properties: {
    error: { type: 'string' },
  },
} as const

export const GetPublicUserProfileSchema = {
  params: {
    type: 'object',
    required: ['userId'],
    additionalProperties: false,
    properties: {
      userId: {
        type: 'integer',
        minimum: 1,
      },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['user', 'relationship'],
      additionalProperties: false,
      properties: {
        user: {
          type: 'object',
          required: [
            'id',
            'username',
            'login42',
            'avatar',
            'isOnline',
            'firstName',
            'lastName',
          ],
          additionalProperties: false,
          properties: {
            ...PublicUserSummarySchema.properties,
            firstName: { type: ['string', 'null'] },
            lastName: { type: ['string', 'null'] },
          },
        },
        relationship: {
          type: 'object',
          required: ['status', 'friendshipId'],
          additionalProperties: false,
          properties: {
            status: {
              type: 'string',
              enum: [
                'SELF',
                'NONE',
                'OUTGOING_PENDING',
                'INCOMING_PENDING',
                'FRIENDS',
              ],
            },
            friendshipId: { type: ['integer', 'null'] },
          },
        },
      },
    },
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export interface SearchUsersRoute extends RouteGenericInterface {
  Querystring: {
    q: string
    page?: number
    limit?: number
  }
  Reply: {
    200: SearchUsersResponse
    401: { error: string }
  }
}

export interface UpdateUsernameRoute extends RouteGenericInterface {
  Body: {
    username: string
  }
}

export const SearchUsersSchema = {
  querystring: {
    type: 'object',
    required: ['q'],
    additionalProperties: false,
    properties: {
      q: {
        type: 'string',
        minLength: 1,
        maxLength: 50,
        pattern: '\\S',
      },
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
        default: 12,
      },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['users', 'pagination'],
      additionalProperties: false,
      properties: {
        users: {
          type: 'array',
          items: PublicUserSummarySchema,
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
  },
} satisfies FastifySchema

export const UpdateUsernameSchema = {
  body: {
    type: 'object',
    required: ['username'],
    additionalProperties: false,
    properties: {
      username: {
        type: 'string',
        minLength: 3,
        maxLength: 30,
        pattern: '^[A-Za-z0-9_-]+$',
      },
    },
  },
} satisfies FastifySchema
