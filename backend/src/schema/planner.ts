import type { RouteGenericInterface, FastifySchema } from "fastify"
import { Temporal } from 'temporal-polyfill';


export interface tasksList {
  author: string,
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
  author: string,
  owner: string,
  ownerId: number
  status: boolean,
  plannerId: number, 
  createdAt: Temporal.Instant,
  modifiedAt: Temporal.Instant,
  description: string, 
  private:boolean, 
  position: number, 
  column: string,
  dueDate: Temporal.Instant | null
}

// collab: what the task details dialog sends; the client names the description desc
export interface taskDetails {
  title?: string,
  desc?: string | null,
  description?: string | null,
  column?: string,
  ownerId?: number | null,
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
  author: string,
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
  ownerId: number | null,
  owner: string | null,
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

export type ImportedPlannerTask = {
  title: string;
  desc: string;
  status: boolean;
  position: number;
  column: "todo" | "progress" | "done" | "none";
  owner: string | null;
  createdAt: string;
  dayOfWeek?: number;
  startTime?: string;
  endTime?: string;
  dueDate: Temporal.Instant
};

export type ImportedPlannerFile = {
  format: "peerly-planner";
  version: 1;
  purpose: "clone";

  // Choix effectué par la checkbox lors de l'envoi
  copyMode: "exact" | "fresh";

  metadata: {
    title: string;
    type: string;
    author: string;
    description?: string;
    createdAt: string;
    exportedAt: string;
  };

  permissions: {
    private: boolean;
    authorizedToRead: string[];
    authorizedToModify: string[];
  };

  tasks: ImportedPlannerTask[];
};

export interface importPlannerRoute extends RouteGenericInterface {
  Body: {
    planner: ImportedPlannerFile;
  };
}

export interface sendPlannerRoute extends RouteGenericInterface {
  Body: {
    recipientUsername: string;
    planner: ImportedPlannerFile;
  };
}

export const ImportPlannerSchema = {
  body: {
    type: "object",
    required: ["planner"],
    additionalProperties: false,
    properties: {
      planner: {
        type: "object",
        required: [
          "format",
          "version",
          "purpose",
          "copyMode",
          "metadata",
          "tasks"
        ],
        properties: {
          format: { type: "string", const: "peerly-planner" },
          version: { type: "number", const: 1 },
          purpose: { type: "string", const: "clone" },
          copyMode: {
            type: "string",
            enum: ["exact", "fresh"]
          },
          
        metadata: {
            type: "object",
            required: [
                "title",
                "type",
                "author",
                "createdAt",
                "exportedAt"
            ],
            properties: {
                title: { type: "string", minLength: 1 },
                type: { type: "string" },
                author: { type: "string" },
                description: { type: "string" },
                createdAt: { type: "string" },
                exportedAt: { type: "string" },
                dayOfWeek: {
                      type: "integer",
                      minimum: 0,
                      maximum: 6
                  },
                  startTime: {
                      type: "string"
                  },
                  endTime: {
                      type: "string"
                  }
            },
            additionalProperties: false
        },

        permissions: {
            type: "object",
            required: [
                "private",
                "authorizedToRead",
                "authorizedToModify"
            ],
            properties: {
                private: { type: "boolean" },
                authorizedToRead: {
                    type: "array",
                    items: { type: "string" }
                },
                authorizedToModify: {
                    type: "array",
                    items: { type: "string" }
                }
            },
            additionalProperties: false
            }
          }
        }
      }
    }
} satisfies FastifySchema;
