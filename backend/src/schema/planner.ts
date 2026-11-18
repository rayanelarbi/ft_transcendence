import type { RouteGenericInterface, FastifySchema } from "fastify"
import { Temporal } from '@js-temporal/polyfill';


export interface tasksList {
  title: string,
  ownerId: number,
  owner: string, 
  createdAt: Temporal.Instant,
  modifiedAt: Temporal.Instant,
  private: boolean,
  tasks: number[],
  allowedToModify: number[],
  allowedToRead: number[],
}

export interface task{ 
  title: string, 
  status: boolean,
  plannerId: number, 
  createdAt: Temporal.Instant,
  modifiedAt: Temporal.Instant,
  description: string
}

export interface listResponse {
  id: number,
  title: string,
  ownerId: number,
  owner: string, 
  private: boolean,
  tasks: number[],
  createdAt: Temporal.Instant,
}

// export interface listBody
// {
//     id: number, 
//     title: string, 
//     tasks: number[],
// }

export interface taskBody
{
  title: string,
  desc: string,
  plannerId: number,
  status: boolean
}

export interface taskResponse
{
  id: number,
  title: string,
  desc: string | null,
  plannerId: number,
  status: boolean
}

export interface listRoute extends RouteGenericInterface {
  Body: {title:string}
  Reply: {
    201: listResponse
    401: listResponse
    500: listResponse
  }
}

export interface taskRoute extends RouteGenericInterface {
  Body: taskBody
  Reply: {
    201: taskResponse
    401: {message: string},
    404: {message: string},
    412: {message: string},
    500: {message: string}
  }
}

export interface taskStatusRoute extends RouteGenericInterface {
  Body: {task: task, id: number}
  Reply: {
    201: taskResponse
    404: {message: string},
    500: {message: string}
  }
}

export const ListSchema = {
  body: {
    type: "object",
    required: ["title"],
    additionalProperties: false,
    properties: {
      title: { type: "string", minLength: 3 },
    },
  },
} satisfies FastifySchema;

export const TaskSchema = {
  body: {
    type: "object",
    required: ["title", "status", "plannerId", "desc"],
    additionalProperties: true,
    properties: {
      title: { type: "string", minLength: 3 },
      status: { type: "boolean"},
      plannerId: { type: "number"},
      desc: { type: "string"},
    },
  },
} satisfies FastifySchema;

export const TaskStatusSchema = {
  body: {
    type: "object",
    required: ["title", "status", "plannerId", "description"],
    additionalProperties: true,
    properties: {
      title: { type: "string", minLength: 3 },
      status: { type: "boolean"},
      plannerId: { type: "number"},
      desc: { type: "string"},
    },
  },
} satisfies FastifySchema;