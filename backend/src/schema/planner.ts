import type { RouteGenericInterface, FastifySchema } from "fastify"
import { Temporal } from 'temporal-polyfill';


export interface tasksList {
  title: string,
  type: string,
  ownerId: number,
  createdAt: Temporal.Instant,
  modifiedAt: Temporal.Instant,
  private: boolean,
}

export interface task{ 
  title: string, 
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
  desc: string | null;
  status: boolean;
  position: number | null;
  column: "todo" | "progress" | "done" | "none" | null;
  owner: string | null;
  createdAt: string;
  dayOfWeek?: number;
  startTime?: string;
  endTime?: string;
  dueDate?: string | null;
};

export type ImportedPlannerFile = {
  format: "peerly-planner";
  version: 1;
  metadata: {
    title: string;
    type: string;
    author: string;
    description?: string;
    createdAt: string;
    exportedAt: string;
  };

  permissions?: {
    private: boolean;
    authorizedToRead: string[];
    authorizedToModify: string[];
  };

  tasks: ImportedPlannerTask[];
} & (
  | { purpose: "backup"; copyMode: null }
  | { purpose: "clone"; copyMode: "exact" | "fresh" }
);

export interface importPlannerRoute extends RouteGenericInterface {
  Body: {
    planner: ImportedPlannerFile;
  };
}

export interface sendPlannerRoute extends RouteGenericInterface {
  Body: {
    recipientUsername: string;
    planner: Extract<ImportedPlannerFile, { purpose: "clone" }>;
  };
}

const cloneMode = {
  properties: {
    purpose: { const: "clone" },
    copyMode: { enum: ["exact", "fresh"] },
  },
};

const plannerFileSchema = {
  type: "object",
  required: ["format", "version", "purpose", "copyMode", "metadata", "tasks"],
  properties: {
    format: { const: "peerly-planner" },
    version: { const: 1 },
    purpose: { enum: ["backup", "clone"] },
    copyMode: { enum: [null, "exact", "fresh"] },
    metadata: {
      type: "object",
      required: ["title", "type", "author", "createdAt", "exportedAt"],
      properties: {
        title: { type: "string", pattern: "\\S" },
        type: { type: "string", pattern: "\\S" },
        author: { type: "string" },
        description: { type: "string" },
        createdAt: { type: "string" },
        exportedAt: { type: "string" },
      },
    },
    permissions: {
      type: "object",
      required: ["private", "authorizedToRead", "authorizedToModify"],
      properties: {
        private: { type: "boolean" },
        authorizedToRead: { type: "array", items: { type: "string" } },
        authorizedToModify: { type: "array", items: { type: "string" } },
      },
    },
    tasks: {
      type: "array",
      items: {
        type: "object",
        required: ["title", "desc", "status", "position", "column", "createdAt"],
        properties: {
          title: { type: "string", pattern: "\\S" },
          desc: { type: ["string", "null"] },
          status: { type: "boolean" },
          position: { type: ["integer", "null"], minimum: -2147483648, maximum: 2147483647 },
          column: { enum: ["todo", "progress", "done", "none", null] },
          owner: { type: ["string", "null"] },
          createdAt: { type: "string" },
          dueDate: { type: ["string", "null"] },
          dayOfWeek: { type: "integer", minimum: 0, maximum: 6 },
          startTime: { type: "string" },
          endTime: { type: "string" },
        },
      },
    },
  },
};

export const ImportPlannerSchema = {
  body: {
    type: "object",
    required: ["planner"],
    properties: {
      planner: {
        ...plannerFileSchema,
        anyOf: [
          { properties: { purpose: { const: "backup" }, copyMode: { const: null } } },
          cloneMode,
        ],
      },
    },
  },
} satisfies FastifySchema;

export const SendPlannerSchema = {
  body: {
    type: "object",
    required: ["recipientUsername", "planner"],
    properties: {
      recipientUsername: { type: "string", pattern: "\\S" },
      planner: {
        ...plannerFileSchema,
        properties: { ...plannerFileSchema.properties, ...cloneMode.properties },
      },
    },
  },
} satisfies FastifySchema;
