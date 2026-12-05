import type { RouteGenericInterface, FastifySchema } from "fastify"
import { Temporal } from 'temporal-polyfill';


export interface tasksList {
  title: string,
  type: string,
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
  description: string, 
  private:boolean, 
  position: number, 
  column: string
}

export interface taskWithIds{ 
  // collab: where the client saw the task before moving it (409 when it moved since)
  from?: {position: number | null, column: string | null},
  id: number,
  title: string, 
  status: boolean,
  plannerId: number, 
  createdAt: Temporal.Instant,
  modifiedAt: Temporal.Instant,
  description: string, 
  private:boolean, 
  position: number, 
  column: string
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

export interface taskBody
{
  title: string,
  desc: string,
  plannerId: number,
  status: boolean,
  position: number, 
  column: string,
  // collab: ISO instant of the day it is planned on (Weekly lists), or null
  dueDate?: string | null
}

export interface taskResponse
{
  id: number,
  title: string,
  desc: string | null,
  plannerId: number,
  status: boolean,
  position: number,
  column: string,
  dueDate: Temporal.Instant | null // collab:
}

export interface listRoute extends RouteGenericInterface {
  Body: {title:string, typeOfList: string}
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
    400: {message: string}, // collab: invalid due date
    401: {message: string},
    403: {message: string},
    404: {message: string},
    412: {message: string},
    500: {message: string}
  }
}

export const ListSchema = {
  body: {
    type: "object",
    required: ["title", "typeOfList"],
    additionalProperties: false,
    properties: {
      title: { type: "string", minLength: 3 },
      typeOfList: { type: "string"},
    },
  },
} satisfies FastifySchema;

export const TaskSchema = {
  body: {
    type: "object",
    required: ["title", "status", "plannerId", "desc", "position"],
    additionalProperties: true,
    properties: {
      title: { type: "string", minLength: 3 },
      status: { type: "boolean"},
      plannerId: { type: "number"},
      desc: { type: "string"},
      position: { type: "number"},
      dueDate: { type: ["string", "null"] } // collab:
    },
  },
} satisfies FastifySchema;
