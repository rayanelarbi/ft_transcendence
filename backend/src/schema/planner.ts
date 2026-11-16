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

export interface listResponse {
  id: number,
  title: string,
  ownerId: number,
  owner: string, 
  private: boolean,
  tasks: number[],
}

export interface listBody
{
    id: number, 
    title: string, 
    tasks: number[],
}

export interface listRoute extends RouteGenericInterface {
  Body: {title:string}
  Reply: {
    200: listResponse
    401: listResponse
    500: listResponse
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