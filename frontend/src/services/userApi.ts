import Conf from '../config'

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

export async function getCurrentUser(signal?: AbortSignal) {
  const response = await fetch(`${Conf.BACKEND_URL}/users/me`, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  if (!response.ok) {
    throw new UserApiError(response.status)
  }

  const data: CurrentUserResponse = await response.json()
  return data.user
}
