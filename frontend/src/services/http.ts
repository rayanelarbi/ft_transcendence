import { refreshSession } from '../api/auth'
import Conf from '../config'

// Error of an API call, with the HTTP status (0 when the backend could not be reached)
export class ApiError extends Error {
  status: number

  constructor(status: number) {
    super(`Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
  }
}

type JsonRequest = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

// Calls the backend with the session cookies. On 401 the session is refreshed
// once and the call retried.
export async function apiRequest<T>(path: string, request: JsonRequest = {}): Promise<T> {
  const send = () => fetch(`${Conf.BACKEND_URL}${path}`, {
    method: request.method ?? 'GET',
    credentials: 'include',
    headers: request.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: request.body !== undefined ? JSON.stringify(request.body) : undefined,
    signal: request.signal,
  })

  let response = await send()

  if (response.status === 401 && await refreshSession()) {
    response = await send()
  }

  if (!response.ok) {
    throw new ApiError(response.status)
  }

  return response.json() as Promise<T>
}

export function isAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError'
}
