import { requestWithSession } from '../services/authApi'

export async function authenticatedFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const response = await requestWithSession(() =>
    fetch(url, {
      ...options,
      credentials: 'include',
    }),
  )
  if (response.status === 401) throw new Error('Session expired')
  return response
}
