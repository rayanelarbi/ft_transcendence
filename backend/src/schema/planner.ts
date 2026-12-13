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
  column?: string | null,
  ownerId?: number | null,
}

// One moved task as the client sends it; `from` is where the client saw the
// task before moving it (409 when it moved since)
export interface taskMove {
  id: number,
  position: number | null,
  column: string | null,
  from?: {position: number | null, column: string | null},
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


export interface InviteRoute extends RouteGenericInterface {
  Body: {
    id: number,
    invited: string
  }
}

export interface CompleteTaskRoute extends RouteGenericInterface {
  Body: {
    id: number
  }
}

export interface UpdateListTitleRoute extends RouteGenericInterface {
  Body: {
    id: number,
    newTitle: string
  }
}

export interface DeleteListRoute extends RouteGenericInterface {
  Body: {
    id: number
  }
}

export interface DeleteTaskRoute extends RouteGenericInterface {
  Body: {
    id: number
  }
}

export interface UpdateTaskTitleRoute extends RouteGenericInterface {
  Body: {
    id: number,
    newTitle: string
  }
}

export interface GetUsersRoute extends RouteGenericInterface {
  Body: {
    id: number
  }
}

export interface UpdatePermissionsRoute extends RouteGenericInterface {
  Body: {
    listId: number,
    userId: number,
    permission: "allowedToRead" | "allowedToModify",
    checked: boolean
  }
}

export interface UpdateTaskDetailsRoute extends RouteGenericInterface {
  Body: {
    id: number,
    desc?: string | null,
    task: taskDetails
  }
}

export interface UpdateTasksPositionsRoute extends RouteGenericInterface {
  Body: {
    tasks: taskMove[]
  }
}


const idSchema = {
    type: "integer",
    minimum: 1
} as const;

// A new or renamed title: 3 to 150 characters once its spaces are trimmed
// (the controllers trim it before saving). "   " or " a " is refused.
const titleSchema = {
    type: "string",
    maxLength: 150,
    pattern: "^\\s*\\S[\\s\\S]+\\S\\s*$"
} as const;

const usernameSchema = {
    type: "string",
    minLength: 1,
    maxLength: 100
} as const;

export const InviteSchema = {
    body: {
        type: "object",
        required: ["id", "invited"],
        additionalProperties: false,
        properties: {
            id: idSchema,
            invited: usernameSchema
        }
    }
} satisfies FastifySchema;

export const CompleteTaskSchema = {
    body: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: {
            id: idSchema
        }
    }
} satisfies FastifySchema;

export const UpdateListTitleSchema = {
    body: {
        type: "object",
        required: ["id", "newTitle"],
        additionalProperties: false,
        properties: {
            id: idSchema,
            newTitle: titleSchema
        }
    }
} satisfies FastifySchema;

export const DeleteListSchema = {
    body: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: {
            id: idSchema
        }
    }
} satisfies FastifySchema;

export const DeleteTaskSchema = {
    body: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: {
            id: idSchema
        }
    }
} satisfies FastifySchema;

export const UpdateTaskTitleSchema = {
    body: {
        type: "object",
        required: ["id", "newTitle"],
        additionalProperties: false,
        properties: {
            id: idSchema,
            newTitle: titleSchema
        }
    }
} satisfies FastifySchema;

export const GetUsersSchema = {
    body: {
        type: "object",
        required: ["id"],
        additionalProperties: false,
        properties: {
            id: idSchema
        }
    }
} satisfies FastifySchema;

export const UpdatePermissionsSchema = {
    body: {
        type: "object",
        required: [
            "listId",
            "userId",
            "permission",
            "checked"
        ],
        additionalProperties: false,
        properties: {
            listId: idSchema,
            userId: idSchema,
            permission: {
                type: "string",
                enum: [
                    "allowedToRead",
                    "allowedToModify"
                ]
            },
            checked: {
                type: "boolean"
            }
        }
    }
} satisfies FastifySchema;

export const UpdateTaskDetailsSchema = {
    body: {
        type: "object",
        required: ["id", "task"],
        additionalProperties: false,
        properties: {
            id: idSchema,

            desc: {
                type: ["string", "null"],
                maxLength: 10000
            },

            task: {
                type: "object",
                additionalProperties: false,
                minProperties: 1,
                properties: {
                    // Imported tasks can have any non-blank title: the dialog sends
                    // it back unchanged. A changed title needs the 3 letters of a
                    // new one; the service checks that (it knows the old title).
                    title: {
                        type: "string",
                        pattern: "\\S"
                    },

                    desc: {
                        type: ["string", "null"],
                        maxLength: 10000
                    },

                    description: {
                        type: ["string", "null"],
                        maxLength: 10000
                    },

                    // null: an imported task without a column; it keeps its column
                    column: {
                        type: ["string", "null"],
                        enum: [
                            "todo",
                            "progress",
                            "done",
                            "none",
                            null
                        ]
                    },

                    ownerId: {
                        anyOf: [
                            idSchema,
                            { type: "null" }
                        ]
                    }
                }
            }
        }
    }
} satisfies FastifySchema;

// createTask stores tasks with position -1 and column "none"; null counts the same.
// Imports keep the file's positions, so any 32-bit integer can be stored.
const positionSchema = {
    type: ["integer", "null"],
    minimum: -2147483648,
    maximum: 2147483647
} as const;

const columnSchema = {
    type: ["string", "null"],
    enum: ["todo", "progress", "done", "none", null]
} as const;

export const UpdateTasksPositionsSchema = {
    body: {
        type: "object",
        required: ["tasks"],
        additionalProperties: false,
        properties: {
            tasks: {
                type: "array",
                minItems: 1,
                maxItems: 500,
                items: {
                    type: "object",
                    required: ["id", "position", "column"],
                    additionalProperties: false,
                    properties: {
                        id: idSchema,
                        position: positionSchema,
                        column: columnSchema,
                        from: {
                            type: "object",
                            additionalProperties: false,
                            properties: {
                                position: positionSchema,
                                column: columnSchema
                            }
                        }
                    }
                }
            }
        }
    }
} satisfies FastifySchema;

export const ListSchema = {
  body: {
    type: "object",
    required: ["title", "typeOfList"],
    additionalProperties: false,
    properties: {
      title: titleSchema,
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
      title: titleSchema,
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
  response: {
    200: {
      type: "object",
      required: ["status"],
      properties: { status: { const: "recipient_not_found" } },
    },
  },
} satisfies FastifySchema;

