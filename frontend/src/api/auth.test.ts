import { describe, expect, it, vi } from 'vitest'

// The real module reads localStorage and starts i18next on import
vi.mock('../i18n/config', () => ({ currentLanguage: () => 'en' }))

const { AuthApiError, isValidRep } = await import('./auth')

describe('isValidRep', () => {
	const valid = { message: 'ok', user: { id: 1, email: 'a@b.c', username: 'pear' } }

	it('accepts a well-formed reply', () => {
		expect(isValidRep(valid)).toBe(true)
	})

	it.each([
		['null', null],
		['a string', 'ok'],
		['no message', { user: valid.user }],
		['no user', { message: 'ok' }],
		['a null user', { message: 'ok', user: null }],
		['a string id', { message: 'ok', user: { ...valid.user, id: '1' } }],
		['no email', { message: 'ok', user: { id: 1, username: 'pear' } }],
		['no username', { message: 'ok', user: { id: 1, email: 'a@b.c' } }],
	])('rejects %s', (_, data) => {
		expect(isValidRep(data)).toBe(false)
	})
})

describe('AuthApiError', () => {
	it('keeps the HTTP status', () => {
		const error = new AuthApiError(409)
		expect(error).toBeInstanceOf(Error)
		expect(error.status).toBe(409)
		expect(error.name).toBe('AuthApiError')
	})
})
