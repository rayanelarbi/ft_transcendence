import { refreshSession } from '../api/auth'
import Conf from '../config'

export type FriendSearchUser = {
  id: number
  username: string
  login42: string | null
  avatar: string
  isOnline: boolean
}

export type UserSearchResponse = {
  users: FriendSearchUser[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export type FriendRequest = {
  id: number
  requesterId: number
  addresseeId: number
  status: 'PENDING' | 'ACCEPTED'
}

export type PendingFriendRequest = {
  id: number
  status: 'PENDING'
  createdAt: string
  user: FriendSearchUser
}

export type FriendRequestsResponse = {
  incoming: PendingFriendRequest[]
  outgoing: PendingFriendRequest[]
}

export type AcceptedFriendship = {
  id: number
  since: string
  user: FriendSearchUser
}

export type FriendsResponse = {
  friends: AcceptedFriendship[]
}

export class FriendApiError extends Error {
  status: number

  constructor(status: number) {
    super(`Friend request failed (${status})`)
    this.name = 'FriendApiError'
    this.status = status
  }
}

async function requestWithSession(request: () => Promise<Response>) {
  let response = await request()

  if (response.status === 401 && await refreshSession()) {
    response = await request()
  }

  return response
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new FriendApiError(response.status)
  }

  return response.json() as Promise<T>
}

export async function searchUsers(
  query: string,
  page = 1,
  limit = 12,
  signal?: AbortSignal,
) {
  const parameters = new URLSearchParams({
    q: query,
    page: page.toString(),
    limit: limit.toString(),
  })

  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/users/search?${parameters}`, {
      credentials: 'include',
      signal,
    }),
  )

  return parseResponse<UserSearchResponse>(response)
}

export async function sendFriendRequest(addresseeId: number, signal?: AbortSignal) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/requests`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresseeId }),
      signal,
    }),
  )

  const data = await parseResponse<{ request: FriendRequest }>(response)
  return data.request
}

export async function getFriendRequests(signal?: AbortSignal) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/requests`, {
      credentials: 'include',
      signal,
    }),
  )

  return parseResponse<FriendRequestsResponse>(response)
}

export async function acceptFriendRequest(requestId: number) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/requests/${requestId}/accept`, {
      method: 'PATCH',
      credentials: 'include',
    }),
  )

  const data = await parseResponse<{ request: FriendRequest }>(response)
  return data.request
}

export async function rejectFriendRequest(requestId: number) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/requests/${requestId}/reject`, {
      method: 'DELETE',
      credentials: 'include',
    }),
  )

  return parseResponse<{ message: string }>(response)
}

export async function cancelFriendRequest(requestId: number) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/requests/${requestId}/cancel`, {
      method: 'DELETE',
      credentials: 'include',
    }),
  )

  return parseResponse<{ message: string }>(response)
}

export async function getFriends(signal?: AbortSignal) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends`, {
      credentials: 'include',
      signal,
    }),
  )

  return parseResponse<FriendsResponse>(response)
}

export async function removeFriend(friendshipId: number) {
  const response = await requestWithSession(() =>
    fetch(`${Conf.BACKEND_URL}/friends/${friendshipId}`, {
      method: 'DELETE',
      credentials: 'include',
    }),
  )

  return parseResponse<{ message: string }>(response)
}
