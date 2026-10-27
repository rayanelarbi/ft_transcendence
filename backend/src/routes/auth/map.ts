// import type { RouteGenericInterface, FastifySchema } from "fastify"

// ///// Expected Request Body: //////////
// export interface RegisterBody {
//   username: string
//   email: string
//   password: string
// }

// export interface LoginBody {
//   email: string
//   password: string
// }


// ///////Expected Request Reply: //////
// export interface LoginResponse {
//   message: string
//   token: string
//   user: {
//     id: number
//     email: string
//     username: string
//   }
// }

// export interface errorResponse {
//   message: string
// }

// //////// Full Roads: ///////////////
// export interface LoginRoute extends RouteGenericInterface {
//   Body: LoginBody
//   Reply: {
//     202: LoginResponse
//     204: errorResponse
//     401: errorResponse
//     404: errorResponse
//     500: errorResponse
//   }
// }

// export interface RegisterRoute extends RouteGenericInterface {
//     Body: RegisterBody,
//     Reply: {
//         201: LoginResponse
//         401: errorResponse
//         500: errorResponse
//     };
// }

// export interface forgotPasswordRoute extends RouteGenericInterface {
//     Body: 
//       {email: string},
//     Reply: {
//         200: LoginResponse
//         404: errorResponse
//         500: errorResponse
//     };
// }

// //////// MESSAGES: /////////
// export const Messages = {
//   USER_REGISTERED: 'Back: User registered.',
//   USER_LOGGED: 'Back: User loged-in.',
//   USER_CREATION_ERROR: 'Back: Error creating user.',
//   INTERNAL_ERROR: 'Back: Internal server error.',
// } as const


// /////// VAlidation Schema: //////
// export const RegisterSchema = {
//   body: {
//     type: "object",
//     required: ["username", "email", "password"],
//     additionalProperties: false,
//     properties: {
//       username: { type: "string", minLength: 3 },
//       email: { type: "string", format: "email" },
//       password: { type: "string", minLength: 8 },
//     },
//   },
// } satisfies FastifySchema;

// export const LoginSchema = {
//   body: {
//     type: "object",
//     required: ["email", "password"],
//     additionalProperties: false,
//     properties: {
//       email: { type: "string", format: "email" },
//       password: { type: "string", minLength: 8 },
//     },
//   },
// } satisfies FastifySchema;

// export const passwordSchema = {
//   body: {
//     type: "object",
//     required: ["email"],
//     additionalProperties: false,
//     properties: {
//       email: { type: "string", format: "email" },
//     },
//   },
// } satisfies FastifySchema;


// //////////// Response function ///////////
// export function userResponseAuth(
//   user: { id: number; email: string; username: string },
//   token: string, 
//   message: string
// ): LoginResponse {
//   return {
//     message,
//     token,
//     user: {
//       id: user.id,
//       email: user.email,
//       username: user.username,
//     },
//   };
// }
