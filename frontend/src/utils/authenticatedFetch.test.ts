import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Conf from '../config'
import { authenticatedFetch } from './authenticatedFetch'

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

	it('does not refresh on other errors', async () => {
		fetchMock.mockResolvedValueOnce(reply(403))

		expect((await authenticatedFetch(URL)).status).toBe(403)
		expect(fetchMock).toHaveBeenCalledTimes(1)
	})
})
