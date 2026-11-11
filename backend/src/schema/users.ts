import type { FastifySchema, RouteGenericInterface } from 'fastify'

export interface UpdateUsernameRoute extends RouteGenericInterface {
  Body: {
    username: string
  }
}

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
