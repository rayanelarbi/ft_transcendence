import type { FastifySchema, RouteGenericInterface } from 'fastify'
import {
  PublicUserSummarySchema,
  type PublicUserSummary,
} from './users.ts'

export const MESSAGE_MAX_LENGTH = 2000
export const CONVERSATION_NAME_MAX_LENGTH = 50
// Members chosen when creating a group, the creator not included
export const GROUP_MAX_INVITES = 49
export const MESSAGES_PAGE_MAX = 100

// export type ConversationRole = 'OWNER' | 'MEMBER'
export type ConversationRole = 'OWNER' | 'ADMIN' | 'MEMBER'

export type ChatMessage = {
  id: number
  conversationId: number
  senderId: number
  // The sender's username, also known once they left the group
  senderName: string
  content: string
  createdAt: string
}

export type ConversationMemberSummary = PublicUserSummary & {
  role: ConversationRole
  // When the member last read the conversation, for read receipts
  lastReadAt: string | null
}

export type ConversationSummary = {
  id: number
  isGroup: boolean
  name: string | null
  createdAt: string
  lastMessageAt: string | null
  members: ConversationMemberSummary[]
  lastMessage: ChatMessage | null
  unreadCount: number
  // A direct message where one of the two users blocked the other: nobody can
  // send in it. Always false for a group.
  isBlocked: boolean
}

type ErrorReply = { error: string }

type ConversationParams = {
  conversationId: number
}

export interface ListConversationsRoute extends RouteGenericInterface {
  Reply: {
    200: { conversations: ConversationSummary[] }
    401: ErrorReply
  }
}

export interface GetConversationRoute extends RouteGenericInterface {
  Params: ConversationParams
  Reply: {
    200: { conversation: ConversationSummary }
    401: ErrorReply
    404: ErrorReply
  }
}

export interface CreateConversationRoute extends RouteGenericInterface {
  Body: {
    userIds: number[]
    name?: string
  }
  Reply: {
    200: { conversation: ConversationSummary }
    201: { conversation: ConversationSummary }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
  }
}

export interface RenameConversationRoute extends RouteGenericInterface {
  Params: ConversationParams
  Body: {
    name: string
  }
  Reply: {
    200: { conversation: ConversationSummary }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
  }
}

export interface ListMessagesRoute extends RouteGenericInterface {
  Params: ConversationParams
  Querystring: {
    before?: number
    limit?: number
  }
  Reply: {
    200: { messages: ChatMessage[]; hasMore: boolean }
    401: ErrorReply
    404: ErrorReply
  }
}

export interface SendMessageRoute extends RouteGenericInterface {
  Params: ConversationParams
  Body: {
    content: string
  }
  Reply: {
    201: { message: ChatMessage }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
    // the other account of a direct message was deleted
    410: ErrorReply
  }
}

export interface MarkReadRoute extends RouteGenericInterface {
  Params: ConversationParams
  Reply: {
    200: { message: string }
    401: ErrorReply
    404: ErrorReply
  }
}

export interface AddMembersRoute extends RouteGenericInterface {
  Params: ConversationParams
  Body: {
    userIds: number[]
  }
  Reply: {
    200: { conversation: ConversationSummary }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
  }
}

export interface LeaveConversationRoute extends RouteGenericInterface {
  Params: ConversationParams
  Reply: {
    200: { message: string }
    400: ErrorReply
    401: ErrorReply
    404: ErrorReply
  }
}

export interface UpdateMemberRoleRoute extends RouteGenericInterface {
  Params: ConversationParams & {
    userId: number
  }
  Body: {
    role: 'ADMIN' | 'MEMBER'
  }
  Reply: {
    200: { conversation: ConversationSummary }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
  }
}

export interface RemoveMemberRoute extends RouteGenericInterface {
  Params: ConversationParams & {
    userId: number
  }
  Reply: {
    200: { conversation: ConversationSummary }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
  }
}

export interface DeleteConversationRoute extends RouteGenericInterface {
  Params: ConversationParams
  Reply: {
    200: { message: string }
    400: ErrorReply
    401: ErrorReply
    403: ErrorReply
    404: ErrorReply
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

const ConversationParamsSchema = {
  type: 'object',
  required: ['conversationId'],
  additionalProperties: false,
  properties: {
    conversationId: { type: 'integer', minimum: 1 },
  },
} as const

const UserIdsSchema = {
  type: 'array',
  minItems: 1,
  maxItems: GROUP_MAX_INVITES,
  uniqueItems: true,
  items: { type: 'integer', minimum: 1 },
} as const

// Rejects names made only of spaces
const ConversationNameSchema = {
  type: 'string',
  minLength: 1,
  maxLength: CONVERSATION_NAME_MAX_LENGTH,
  pattern: '\\S',
} as const

const ChatMessageSchema = {
  type: 'object',
  required: ['id', 'conversationId', 'senderId', 'senderName', 'content', 'createdAt'],
  additionalProperties: false,
  properties: {
    id: { type: 'integer' },
    conversationId: { type: 'integer' },
    senderId: { type: 'integer' },
    senderName: { type: 'string' },
    content: { type: 'string' },
    createdAt: { type: 'string' },
  },
} as const

const ConversationMemberSchema = {
  type: 'object',
  required: [...PublicUserSummarySchema.required, 'role', 'lastReadAt'],
  additionalProperties: false,
  properties: {
    ...PublicUserSummarySchema.properties,
    role: { type: 'string', enum: ['OWNER', 'ADMIN', 'MEMBER'] },
    lastReadAt: { type: ['string', 'null'] },
  },
} as const

const ConversationSummarySchema = {
  type: 'object',
  required: [
    'id',
    'isGroup',
    'name',
    'createdAt',
    'lastMessageAt',
    'members',
    'lastMessage',
    'unreadCount',
    'isBlocked',
  ],
  additionalProperties: false,
  properties: {
    id: { type: 'integer' },
    isGroup: { type: 'boolean' },
    name: { type: ['string', 'null'] },
    createdAt: { type: 'string' },
    lastMessageAt: { type: ['string', 'null'] },
    members: { type: 'array', items: ConversationMemberSchema },
    lastMessage: { anyOf: [ChatMessageSchema, { type: 'null' }] },
    unreadCount: { type: 'integer' },
    isBlocked: { type: 'boolean' },
  },
} as const

const ConversationResponseSchema = {
  type: 'object',
  required: ['conversation'],
  additionalProperties: false,
  properties: {
    conversation: ConversationSummarySchema,
  },
} as const

export const ListConversationsSchema = {
  response: {
    200: {
      type: 'object',
      required: ['conversations'],
      additionalProperties: false,
      properties: {
        conversations: { type: 'array', items: ConversationSummarySchema },
      },
    },
    401: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const GetConversationSchema = {
  params: ConversationParamsSchema,
  response: {
    200: ConversationResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const CreateConversationSchema = {
  body: {
    type: 'object',
    required: ['userIds'],
    additionalProperties: false,
    properties: {
      userIds: UserIdsSchema,
      name: ConversationNameSchema,
    },
  },
  response: {
    200: ConversationResponseSchema,
    201: ConversationResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const RenameConversationSchema = {
  params: ConversationParamsSchema,
  body: {
    type: 'object',
    required: ['name'],
    additionalProperties: false,
    properties: {
      name: ConversationNameSchema,
    },
  },
  response: {
    200: ConversationResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const ListMessagesSchema = {
  params: ConversationParamsSchema,
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: {
      before: { type: 'integer', minimum: 1 },
      limit: { type: 'integer', minimum: 1, maximum: MESSAGES_PAGE_MAX },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['messages', 'hasMore'],
      additionalProperties: false,
      properties: {
        messages: { type: 'array', items: ChatMessageSchema },
        hasMore: { type: 'boolean' },
      },
    },
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const SendMessageSchema = {
  params: ConversationParamsSchema,
  body: {
    type: 'object',
    required: ['content'],
    additionalProperties: false,
    properties: {
      content: {
        type: 'string',
        minLength: 1,
        maxLength: MESSAGE_MAX_LENGTH,
        pattern: '\\S',
      },
    },
  },
  response: {
    201: {
      type: 'object',
      required: ['message'],
      additionalProperties: false,
      properties: {
        message: ChatMessageSchema,
      },
    },
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
    410: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const MarkReadSchema = {
  params: ConversationParamsSchema,
  response: {
    200: MessageResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const AddMembersSchema = {
  params: ConversationParamsSchema,
  body: {
    type: 'object',
    required: ['userIds'],
    additionalProperties: false,
    properties: {
      userIds: UserIdsSchema,
    },
  },
  response: {
    200: ConversationResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const LeaveConversationSchema = {
  params: ConversationParamsSchema,
  response: {
    200: MessageResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const UpdateMemberRoleSchema = {
  params: {
    type: 'object',
    required: ['conversationId', 'userId'],
    additionalProperties: false,
    properties: {
      conversationId: { type: 'integer', minimum: 1 },
      userId: { type: 'integer', minimum: 1 },
    },
  },
  body: {
    type: 'object',
    required: ['role'],
    additionalProperties: false,
    properties: {
      role: {
        type: 'string',
        enum: ['ADMIN', 'MEMBER'],
      },
    },
  },
  response: {
    200: ConversationResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const RemoveMemberSchema = {
  params: {
    type: 'object',
    required: ['conversationId', 'userId'],
    additionalProperties: false,
    properties: {
      conversationId: { type: 'integer', minimum: 1 },
      userId: { type: 'integer', minimum: 1 },
    },
  },
  response: {
    200: ConversationResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema

export const DeleteConversationSchema = {
  params: ConversationParamsSchema,
  response: {
    200: MessageResponseSchema,
    400: ErrorResponseSchema,
    401: ErrorResponseSchema,
    403: ErrorResponseSchema,
    404: ErrorResponseSchema,
  },
} satisfies FastifySchema