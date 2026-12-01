import type { RouteGenericInterface, FastifySchema } from "fastify"

export type Language = 'en' | 'fr' | 'es'

///// Expected Request Body: //////////
export interface RegisterBody {
  username: string
  email: string
  password: string
  language?: Language
}

export interface LoginBody {
  email: string
  password: string
}


///////Expected Request Reply: //////
export interface LoginResponse {
  message: string
  user: {
    id: number
    email: string
    username: string
  }
}

export interface errorResponse {
  message: string
}

//////// Full Roads: ///////////////
export interface LoginRoute extends RouteGenericInterface {
  Body: LoginBody
  Reply: {
    202: LoginResponse
    401: errorResponse
    // Right password, but the email address is not confirmed yet
    403: errorResponse
    500: errorResponse
  }
}

export interface RegisterRoute extends RouteGenericInterface {
    Body: RegisterBody,
    Reply: {
        201: LoginResponse
        409: errorResponse
        500: errorResponse
    };
}

export interface forgotPasswordRoute extends RouteGenericInterface {
    Body: {
        email: string
        language?: Language
    },
    Reply: {
        // sent: reset email sent / intra: account signs in with 42 only / unknown: no account
        200: { status: 'sent' | 'intra' | 'unknown' }
        500: errorResponse
    };
}

export interface ResetPasswordRoute extends RouteGenericInterface {
    Body: {
        token: string
        password: string
    },
    Reply: {
        204: null
        400: errorResponse
        500: errorResponse
    };
}

export interface VerifyEmailRoute extends RouteGenericInterface {
    Body: {
        token: string
    },
    Reply: {
        200: LoginResponse
        400: errorResponse
        500: errorResponse
    };
}

export interface ResendVerificationRoute extends RouteGenericInterface {
    Body: {
        email: string
        language?: Language
    },
    Reply: {
        // Same answer whether or not a confirmation email was sent
        204: null
        500: errorResponse
    };
}

export interface SetPasswordRoute extends RouteGenericInterface {
    Body: {
        password: string
    },
    Reply: {
        204: null
        401: errorResponse
        409: errorResponse
        500: errorResponse
    };
}

export interface IntraCallbackRoute extends RouteGenericInterface {
    Querystring: {
      code: string
    }
}

/////// 42 API responses: //////
export interface IntraTokenResponse {
  access_token?: string
}

export interface IntraUserResponse {
  id: number
  login: string
  email: string
  image: {
    link: string
  }
  first_name: string
  last_name: string
  wallet?: number
  correction_point?: number
  pool_month?: string | null
  pool_year?: string | null
  campus?: Array<{
    id: number
    name: string
  }>
  cursus_users?: Array<{
    level: number
    begin_at?: string | null
    end_at?: string | null
    cursus: {
      id: number
      name: string
    }
    skills?: Array<{
      id: number
      name: string
      level: number
    }>
  }>
  projects_users?: Array<{
    id: number
    status: string
    final_mark: number | null
    'validated?'?: boolean | null
    marked_at?: string | null
    created_at?: string | null
    updated_at?: string | null
    cursus_ids?: number[]
    project: {
      id: number
      name: string
      slug: string
    }
  }>
}

//////// MESSAGES: /////////
export const Messages = {
  USER_REGISTERED: 'Back: User registered.',
  USER_LOGGED: 'Back: User loged-in.',
  USER_CREATION_ERROR: 'Back: Error creating user.',
  INVALID_CREDENTIALS: 'Back: Invalid email or password.',
  INTERNAL_ERROR: 'Back: Internal server error.',
  RESET_TOKEN_INVALID: 'Back: Reset link is invalid or expired.',
  EMAIL_NOT_VERIFIED: 'Back: Email address not confirmed yet.',
  VERIFICATION_TOKEN_INVALID: 'Back: Confirmation link is invalid or expired.',
  PASSWORD_ALREADY_SET: 'Back: This account already has a password.',
  PASSWORD_REQUIRED: 'Back: Choose a password first.',
} as const


/////// VAlidation Schema: //////
export const RegisterSchema = {
  body: {
    type: "object",
    required: ["username", "email", "password"],
    additionalProperties: false,
    properties: {
      username: { type: "string", minLength: 3 },
      email: { type: "string", format: "email" },
      password: { type: "string", minLength: 8 },
      language: { type: "string", enum: ["en", "fr", "es"] },
    },
  },
} satisfies FastifySchema;

export const LoginSchema = {
  body: {
    type: "object",
    required: ["email", "password"],
    additionalProperties: false,
    properties: {
      email: { type: "string", format: "email" },
      password: { type: "string", minLength: 1 },
    },
  },
} satisfies FastifySchema;

export const passwordSchema = {
  body: {
    type: "object",
    required: ["email"],
    additionalProperties: false,
    properties: {
      email: { type: "string", format: "email" },
      language: { type: "string", enum: ["en", "fr", "es"] },
    },
  },
} satisfies FastifySchema;

// Same password rule as RegisterSchema
export const ResetPasswordSchema = {
  body: {
    type: "object",
    required: ["token", "password"],
    additionalProperties: false,
    properties: {
      token: { type: "string", minLength: 1 },
      password: { type: "string", minLength: 8 },
    },
  },
} satisfies FastifySchema;

export const VerifyEmailSchema = {
  body: {
    type: "object",
    required: ["token"],
    additionalProperties: false,
    properties: {
      token: { type: "string", minLength: 1 },
    },
  },
} satisfies FastifySchema;

export const ResendVerificationSchema = {
  body: {
    type: "object",
    required: ["email"],
    additionalProperties: false,
    properties: {
      email: { type: "string", format: "email" },
      language: { type: "string", enum: ["en", "fr", "es"] },
    },
  },
} satisfies FastifySchema;

// Same password rule as RegisterSchema
export const SetPasswordSchema = {
  body: {
    type: "object",
    required: ["password"],
    additionalProperties: false,
    properties: {
      password: { type: "string", minLength: 8 },
    },
  },
} satisfies FastifySchema;


//////////// Response function ///////////
export function userResponseAuth(
  user: { id: number; email: string; username: string },
  message: string
): LoginResponse {
  return {
    message,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
  };
}


