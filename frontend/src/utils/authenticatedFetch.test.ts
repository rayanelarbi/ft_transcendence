import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Conf from '../config'
import { authenticatedFetch } from './authenticatedFetch'

// The refresh goes through api/auth, which imports the i18n config (reads localStorage)
vi.mock('../i18n/config', () => ({ currentLanguage: () => 'en' }))

const URL = 'https://api.test/users/me'
const REFRESH = `${Conf.BACKEND_URL}/auth/refresh`
const reply = (status: number) => new Response(null, { status })

describe('authenticatedFetch', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('makes a single call when the session is valid', async () => {
    fetchMock.mockResolvedValueOnce(reply(200))

    const response = await authenticatedFetch(URL, { method: 'PATCH' })

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(URL, { method: 'PATCH', credentials: 'include' })
  })

  it('renews before protected requests when the access cookie is about to expire', async () => {
    const expiry = Math.floor(Date.now() / 1000) + 10
    vi.stubGlobal('document', { cookie: `peerlyAccessExpiresAt=${expiry}` })
    fetchMock
      .mockResolvedValueOnce(reply(204))
      .mockResolvedValueOnce(reply(200))
      .mockResolvedValueOnce(reply(204))

    const responses = await Promise.all([authenticatedFetch(URL), authenticatedFetch(URL)])

    expect(responses.map((response) => response.status)).toEqual([200, 204])
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([REFRESH, URL, URL])
  })

  it('does not send a protected request if the known session has expired and cannot be renewed', async () => {
    const expiry = Math.floor(Date.now() / 1000) - 10
    vi.stubGlobal('document', { cookie: `peerlyAccessExpiresAt=${expiry}` })
    fetchMock.mockResolvedValueOnce(reply(401))

    await expect(authenticatedFetch(URL)).rejects.toThrow('Session expired')
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([REFRESH])
  })

  it('refreshes the session on 401, then retries', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(204))
      .mockResolvedValueOnce(reply(200))

    const response = await authenticatedFetch(URL)

    expect(response.status).toBe(200)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([URL, REFRESH, URL])
    expect(fetchMock.mock.calls[1][1]).toEqual({ method: 'POST', credentials: 'include' })
  })

  it('throws when the refresh fails', async () => {
    fetchMock.mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401))

    await expect(authenticatedFetch(URL)).rejects.toThrow('Session expired')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shares one refresh between parallel 401s', async () => {
    // The backend rotates the refresh token: a second /auth/refresh would sign the user out
    fetchMock.mockImplementation(async (url) => {
      if (url === REFRESH) return reply(204)
      return reply(fetchMock.mock.calls.filter(([u]) => u === URL).length <= 2 ? 401 : 200)
    })

    const responses = await Promise.all([authenticatedFetch(URL), authenticatedFetch(URL)])

    expect(responses.map((r) => r.status)).toEqual([200, 200])
    expect(fetchMock.mock.calls.filter(([url]) => url === REFRESH)).toHaveLength(1)
  })

  it('does not refresh on other errors', async () => {
    fetchMock.mockResolvedValueOnce(reply(403))

    expect((await authenticatedFetch(URL)).status).toBe(403)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
