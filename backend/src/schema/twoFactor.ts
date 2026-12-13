import type { RouteGenericInterface, FastifySchema } from "fastify"
import type { Language, LoginResponse, errorResponse } from "./auth.ts"
import type { TwoFactorMethod } from "../service/twoFactor.ts"

export const TwoFactorMessages = {
  REQUIRED: 'Back: Two-factor code required.',
  CHALLENGE_INVALID: 'Back: Sign-in expired, start again.',
  INVALID_CODE: 'Back: Invalid code.',
  METHOD_OFF: 'Back: This method is not enabled.',
  EMAIL_COOLDOWN: 'Back: Wait a little before asking for a new code.',
  EMAIL_LIMIT: 'Back: No more email codes for this sign-in, start again.',
  NO_TOTP_SETUP: 'Back: Start the authenticator setup first.',
  ALREADY_ENABLED: 'Back: Already enabled.',
} as const

const language = { type: "string", enum: ["en", "fr", "es"] } as const
const currentPassword = { type: "string", minLength: 1 } as const

// What /auth/login and the 42 callback answer instead of a session
export interface TwoFactorRequiredResponse {
  message: string
  twoFactor: { methods: TwoFactorMethod[] }
}

//   ---=== Sign-in (the challenge is in a cookie) ===---

export interface ChallengeRoute extends RouteGenericInterface {
  Reply: {
    200: { methods: TwoFactorMethod[] }
    401: errorResponse
  }
}

export const SendEmailCodeSchema = {
  body: {
    type: "object",
    additionalProperties: false,
    properties: { language },
  },
} satisfies FastifySchema;

export interface SendEmailCodeRoute extends RouteGenericInterface {
  Body: { language?: Language }
  Reply: {
    204: null
    400: errorResponse
    401: errorResponse
    // Cooldown, or limitReached: no more codes for this sign-in, waiting will not help
    429: errorResponse & { limitReached?: true }
    500: errorResponse
  }
}

export const VerifySchema = {
  body: {
    type: "object",
    required: ["method", "code"],
    additionalProperties: false,
    properties: {
      method: { type: "string", enum: ["totp", "email"] },
      code: { type: "string", pattern: "^[0-9]{6}$" },
    },
  },
} satisfies FastifySchema;

export interface VerifyRoute extends RouteGenericInterface {
  Body: { method: TwoFactorMethod; code: string }
  Reply: {
    202: LoginResponse
    // Wrong code: the challenge stays usable until it runs out of attempts
    400: errorResponse & { attemptsLeft?: number }
    401: errorResponse
    500: errorResponse
  }
}

//   ---=== Settings (need a session) ===---

export interface StatusRoute extends RouteGenericInterface {
  Reply: {
    200: { totp: boolean; email: boolean }
    401: errorResponse
    500: errorResponse
  }
}

export const PasswordSchema = {
  body: {
    type: "object",
    required: ["currentPassword"],
    additionalProperties: false,
    properties: { currentPassword, language },
  },
} satisfies FastifySchema;

export interface PasswordRoute extends RouteGenericInterface {
  Body: { currentPassword: string; language?: Language }
}

export interface TotpSetupRoute extends PasswordRoute {
  Reply: {
    // The secret, to type by hand, and the otpauth:// link of the QR code
    200: { secret: string; uri: string }
    401: errorResponse
    // Wrong password (see ChangePasswordRoute)
    403: errorResponse
    409: errorResponse
    500: errorResponse
  }
}

export const TotpConfirmSchema = {
  body: {
    type: "object",
    required: ["code"],
    additionalProperties: false,
    properties: { code: { type: "string", pattern: "^[0-9]{6}$" } },
  },
} satisfies FastifySchema;

export interface TotpConfirmRoute extends RouteGenericInterface {
  Body: { code: string }
  Reply: {
    204: null
    400: errorResponse
    401: errorResponse
    409: errorResponse
    500: errorResponse
  }
}

export interface EnableEmailRoute extends PasswordRoute {
  Reply: {
    204: null
    401: errorResponse
    403: errorResponse
    409: errorResponse
    500: errorResponse
  }
}

export const DisableSchema = {
  body: {
    type: "object",
    required: ["method", "currentPassword"],
    additionalProperties: false,
    properties: {
      method: { type: "string", enum: ["totp", "email"] },
      currentPassword,
      language,
    },
  },
} satisfies FastifySchema;

export interface DisableRoute extends RouteGenericInterface {
  Body: { method: TwoFactorMethod; currentPassword: string; language?: Language }
  Reply: {
    204: null
    401: errorResponse
    403: errorResponse
    500: errorResponse
  }
}
