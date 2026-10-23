import type { RouteGenericInterface } from "fastify"

//////// MESSAGES: /////////
export const Messages = {
  USER_REGISTERED: 'User registered.',
  USER_LOGGED: 'User loged-in.',
  USER_CREATION_ERROR: 'Error creating user.',
  INTERNAL_ERROR: 'Internal server error.',
} as const

///// Expected Request Body: //////////
export interface RegisterBody {
  username: string
  email: string
  password: string
}

export interface LoginBody {
  email: string
  password: string
}



///////Expected Request Reply: //////
export interface LoginResponse {
  message: string
  token: string
  user: {
    id: number
    email: string
    username: string
  }
}

export interface ApiError {
  message: string
}



//////// Full Roads: ///////////////
export interface LoginRoute extends RouteGenericInterface {
  Body: LoginBody
  Reply: {
    202: LoginResponse
    401: ApiError
    500: ApiError
  }
}

export interface RegisterRoute extends RouteGenericInterface {
  Body: RegisterBody
  Reply: {
    201: LoginResponse
    401: ApiError
    500: ApiError
  }
}
