import Conf from '../config'
import { refreshSession } from '../api/auth'

export type CurrentUser = {
  id: number
  id42: number | null
  login42: string | null
  email: string
  avatar: string
  firstName: string | null
  lastName: string | null
  username: string
  registrationCompleted: boolean
}

type CurrentUserResponse = {
  user: CurrentUser
}

export class UserApiError extends Error {
  status: number

  constructor(status: number) {
    super(`Unable to load the current user (${status})`)
    this.name = 'UserApiError'
    this.status = status
  }
}

function fetchCurrentUser(signal?: AbortSignal) {
  return fetch(`${Conf.BACKEND_URL}/users/me`, {
    method: 'GET',
    credentials: 'include',
    signal,
  })
}

function patchCurrentUsername(username: string, signal?: AbortSignal) {
  return fetch(`${Conf.BACKEND_URL}/users/me`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
    signal,
  })
}

async function parseCurrentUser(response: Response) {
  if (!response.ok) {
    throw new UserApiError(response.status)
  }

  const data: CurrentUserResponse = await response.json()
  return data.user
}

export async function getCurrentUser(signal?: AbortSignal) {
  let response = await fetchCurrentUser(signal)

  // The session JWT is short-lived: renew it once with the refresh token before giving up.
  if (response.status === 401 && await refreshSession()) {
    response = await fetchCurrentUser(signal)
  }

  return parseCurrentUser(response)
}

export async function updateCurrentUsername(username: string, signal?: AbortSignal) {
  let response = await patchCurrentUsername(username, signal)

  if (response.status === 401 && await refreshSession()) {
    response = await patchCurrentUsername(username, signal)
  }

  return parseCurrentUser(response)
}
