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
  // False for an account created through 42 that has not chosen a password yet
  hasPassword: boolean
  // ADMIN opens the admin panel
  role: UserRole
}

export type UserRole = 'USER' | 'ADMIN'

export type IntraSkill = {
  name: string
  level: number
}

export type IntraProject = {
  projectId: number
  name: string
  slug: string
  status: string
  finalMark: number | null
  validated: boolean | null
  markedAt: string | null
}

export type IntraStats = {
  campus: string | null
  cursus: string | null
  level: number | null
  wallet: number | null
  correctionPoints: number | null
  poolMonth: string | null
  poolYear: string | null
  updatedAt: string
  skills: IntraSkill[]
  projects: IntraProject[]
  summary: {
    passed: number
    failed: number
    inProgress: number
    averageMark: number | null
  }
}

type CurrentUserResponse = {
  user: CurrentUser
}

export type PublicUserProfile = {
  id: number
  username: string
  login42: string | null
  avatar: string
  isOnline: boolean
  firstName: string | null
  lastName: string | null
}

export type UserRelationshipStatus =
  | 'SELF'
  | 'NONE'
  | 'OUTGOING_PENDING'
  | 'INCOMING_PENDING'
  | 'FRIENDS'

export type PublicUserProfileResponse = {
  user: PublicUserProfile
  relationship: {
    status: UserRelationshipStatus
    friendshipId: number | null
  }
}

type IntraStatsResponse = {
  stats: IntraStats | null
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

function fetchCurrentUser42Stats(signal?: AbortSignal) {
  return fetch(`${Conf.BACKEND_URL}/users/me/42-stats`, {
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

function patchCurrentAvatar(file: File, signal?: AbortSignal) {
  const body = new FormData()
  body.append('avatar', file)

  return fetch(`${Conf.BACKEND_URL}/users/me/avatar`, {
    method: 'PATCH',
    credentials: 'include',
    body,
    signal,
  })
}

function deleteCurrentAvatar(signal?: AbortSignal) {
  return fetch(`${Conf.BACKEND_URL}/users/me/avatar`, {
    method: 'DELETE',
    credentials: 'include',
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

// Sent when a page finds out the account's role changed (an /admin route
// answered 403): the header loads the role again to hide or show its Admin link
export const ROLE_CHANGED_EVENT = 'peerly:role-changed'

export function notifyRoleChanged() {
  window.dispatchEvent(new Event(ROLE_CHANGED_EVENT))
}

export async function getCurrentUser(signal?: AbortSignal) {
  let response = await fetchCurrentUser(signal)

  // The session JWT is short-lived: renew it once with the refresh token before giving up.
  if (response.status === 401 && await refreshSession()) {
    response = await fetchCurrentUser(signal)
  }

  return parseCurrentUser(response)
}

type SessionResponse =
  | { user: CurrentUser }
  | { user: null; canRefresh: boolean }

function fetchSession() {
  return fetch(`${Conf.BACKEND_URL}/auth/me`, {
    method: 'GET',
    credentials: 'include',
  })
}

async function parseSession(response: Response) {
  if (!response.ok) {
    throw new UserApiError(response.status)
  }
  return await response.json() as SessionResponse
}

async function loadSignedInUser() {
  let session = await parseSession(await fetchSession())

  if (!session.user && session.canRefresh && await refreshSession()) {
    session = await parseSession(await fetchSession())
  }

  return session.user
}

let pendingSession: Promise<CurrentUser | null> | null = null

// Session check for the router: the signed-in user, or null without a session.
// GET /auth/me never answers 401, so a signed-out visit logs no failed request.
// Loaders running together (/admin checks the session twice) share one check, so they
// never see the refresh token change under them.
export function getSignedInUser() {
  pendingSession ??= loadSignedInUser().finally(() => { pendingSession = null })
  return pendingSession
}

export async function getPublicUserProfile(
  userId: number,
  signal?: AbortSignal,
) {
  const request = () => fetch(`${Conf.BACKEND_URL}/users/${userId}`, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  let response = await request()

  if (response.status === 401 && await refreshSession()) {
    response = await request()
  }

  if (!response.ok) {
    throw new UserApiError(response.status)
  }

  return response.json() as Promise<PublicUserProfileResponse>
}

export async function getCurrentUser42Stats(signal?: AbortSignal) {
  let response = await fetchCurrentUser42Stats(signal)

  if (response.status === 401 && await refreshSession()) {
    response = await fetchCurrentUser42Stats(signal)
  }

  if (!response.ok) {
    throw new UserApiError(response.status)
  }

  const data: IntraStatsResponse = await response.json()
  return data.stats
}

export async function updateCurrentUsername(username: string, signal?: AbortSignal) {
  let response = await patchCurrentUsername(username, signal)

  if (response.status === 401 && await refreshSession()) {
    response = await patchCurrentUsername(username, signal)
  }

  return parseCurrentUser(response)
}

export async function updateCurrentAvatar(file: File, signal?: AbortSignal) {
  let response = await patchCurrentAvatar(file, signal)

  if (response.status === 401 && await refreshSession()) {
    response = await patchCurrentAvatar(file, signal)
  }

  return parseCurrentUser(response)
}

export async function resetCurrentAvatar(signal?: AbortSignal) {
  let response = await deleteCurrentAvatar(signal)

  if (response.status === 401 && await refreshSession()) {
    response = await deleteCurrentAvatar(signal)
  }

  return parseCurrentUser(response)
}

function postPresence(signal?: AbortSignal) {
  return fetch(`${Conf.BACKEND_URL}/users/me/presence`, {
    method: 'POST',
    credentials: 'include',
    signal,
  })
}

export async function updatePresence(signal?: AbortSignal) {
  let response = await postPresence(signal)

  if (response.status === 401 && await refreshSession()) {
    response = await postPresence(signal)
  }

  if (!response.ok) {
    throw new UserApiError(response.status)
  }
}
