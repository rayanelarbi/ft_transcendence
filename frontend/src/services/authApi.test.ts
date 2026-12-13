import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The real module reads localStorage and starts i18next on import
vi.mock('../i18n/config', () => ({ currentLanguage: () => 'en' }))

const {
  AuthApiError,
  changeEmailApi,
  changePasswordApi,
  confirmEmailChangeApi,
  deleteAccountApi,
  isValidRep,
  loginApi,
  logoutOtherSessionsApi,
  registerApi,
} = await import('./authApi')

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

// Answers fetch calls in order and records the paths and bodies sent
function mockFetch(...statuses: (number | [number, unknown])[]) {
  const fetchMock = vi.fn(async () => {
    const next = statuses.shift() ?? 500
    const [status, body] = Array.isArray(next) ? next : [next, undefined]
    return new Response(body === undefined ? null : JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  const calls = () =>
    fetchMock.mock.calls.map((call) => {
      const [url, init] = call as unknown as [string, RequestInit]
      return {
        path: url.replace(/^.*\/auth\//, ''),
        body: init.body ? JSON.parse(init.body as string) : undefined,
      }
    })
  return { calls }
}

describe('login outcomes', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each(['invalid_credentials', 'email_not_verified'])(
    'accepts the form outcome %s',
    async (status) => {
      mockFetch([200, { status }])
      await expect(loginApi('ada@peerly.test', 'wrong')).resolves.toEqual({ status })
    },
  )

  it('rejects a malformed outcome as an API error', async () => {
    mockFetch([200, { status: 'unrecognized' }])
    await expect(loginApi('ada@peerly.test', 'wrong')).rejects.toBeInstanceOf(AuthApiError)
  })

  it('reports a signed-in user from the authenticated reply', async () => {
    const session = { message: 'ok', user: { id: 1, email: 'ada@peerly.test', username: 'ada' } }
    mockFetch([202, session])
    await expect(loginApi('ada@peerly.test', 'right')).resolves.toEqual({
      status: 'signed_in',
      session,
    })
  })
})

describe('registration outcomes', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reports a duplicate account as a form outcome', async () => {
    mockFetch([200, { status: 'user_exists' }])
    await expect(registerApi('ada', 'ada@peerly.test', 'Example123!')).resolves.toBe('user_exists')
  })

  it('accepts a newly created account', async () => {
    mockFetch([201, { message: 'ok', user: { id: 1, email: 'ada@peerly.test', username: 'ada' } }])
    await expect(registerApi('ada', 'ada@peerly.test', 'Example123!')).resolves.toBe('registered')
  })
})

describe('routes that need a session', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('send the current language with the body', async () => {
    const { calls } = mockFetch(204)
    await changePasswordApi('old-password', 'new-password')

    expect(calls()).toEqual([
      {
        path: 'change_password',
        body: { currentPassword: 'old-password', newPassword: 'new-password', language: 'en' },
      },
    ])
  })

  it('renew an expired session once, then send the request again', async () => {
    const { calls } = mockFetch(401, 204, 202)
    await changeEmailApi('new@peerly.test', 'password')

    expect(calls().map((call) => call.path)).toEqual(['change_email', 'refresh', 'change_email'])
  })

  it('give up when the session cannot be renewed', async () => {
    const { calls } = mockFetch(401, 401)

    await expect(logoutOtherSessionsApi()).rejects.toMatchObject({ status: 401 })
    expect(calls().map((call) => call.path)).toEqual(['logout_others', 'refresh'])
  })

  // A wrong password must not look like an expired session
  it('report a wrong password (403) without renewing the session', async () => {
    const { calls } = mockFetch(403)

    await expect(deleteAccountApi('wrong')).rejects.toMatchObject({ status: 403 })
    expect(calls()).toEqual([
      { path: 'delete_account', body: { currentPassword: 'wrong', language: 'en' } },
    ])
  })
})

describe('confirmEmailChangeApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the new address', async () => {
    const { calls } = mockFetch([200, { email: 'new@peerly.test' }])

    await expect(confirmEmailChangeApi('abc')).resolves.toBe('new@peerly.test')
    expect(calls()).toEqual([
      { path: 'confirm_email_change', body: { token: 'abc', language: 'en' } },
    ])
  })

  it('does not try to renew a session: it needs none', async () => {
    const { calls } = mockFetch(400)

    await expect(confirmEmailChangeApi('used')).rejects.toBeInstanceOf(AuthApiError)
    expect(calls()).toHaveLength(1)
  })

  it('refuses a reply without an address', async () => {
    mockFetch([200, {}])

    await expect(confirmEmailChangeApi('abc')).rejects.toBeInstanceOf(AuthApiError)
  })
})
