import type { FastifySchema, RouteGenericInterface } from 'fastify'

// POST /planner/updateTaskDueDate: plans a task on a day of the Weekly view
export interface TaskDueDateRoute extends RouteGenericInterface {
  Body: {
    id: number
    // ISO instant of the day, or null to unschedule the task
    dueDate: string | null
    // The due date the client saw: 409 when another user changed it since
    from?: string | null
  }
}

export const TaskDueDateSchema = {
  body: {
    type: 'object',
    required: ['id', 'dueDate'],
    additionalProperties: false,
    properties: {
      id: { type: 'integer', minimum: 1 },
      dueDate: { type: ['string', 'null'] },
      from: { type: ['string', 'null'] },
    },
  },
} satisfies FastifySchema
