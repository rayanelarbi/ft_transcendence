import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as controller from '../src/controller/auth.ts'
import authRoutes from '../src/routes/auth/index.ts'

// Only the wiring is tested here: paths, session check and body validation.
// The controllers have their own tests.
vi.mock('../src/controller/auth.ts')

const app = Fastify()

beforeAll(async () => {
  // Stands in for the JWT check of plugins/02-jwt.ts
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers['x-test-user'] !== 'ada') {
      await reply.code(401).send({ error: 'Unauthorized' })
      return
    }
    request.user = { id: 7, username: 'ada', email: 'ada@peerly.test', sessionToken: 'session' }
  })
  await app.register(authRoutes, { prefix: '/auth' })
  await app.ready()
})

afterAll(() => app.close())

beforeEach(() => {
  vi.resetAllMocks()
  for (const name of [
    'changePassword',
    'logoutOtherSessions',
    'changeEmail',
    'confirmEmailChange',
    'deleteAccount',
  ] as const) {
    vi.mocked(controller[name]).mockImplementation(
      async (_app, _req, rep) => rep.code(204).send(null) as never,
    )
  }
})

function post(url: string, body?: object, signedIn = true) {
  return app.inject({
    method: 'POST',
    url,
    headers: signedIn ? { 'x-test-user': 'ada' } : {},
    ...(body ? { payload: body } : {}),
  })
}

const PASSWORD = { currentPassword: 'old-password', newPassword: 'new-password' }

describe('routes that need a session', () => {
  it.each([
    ['/auth/change_password', PASSWORD],
    ['/auth/change_email', { newEmail: 'new@peerly.test', currentPassword: 'pw' }],
    ['/auth/delete_account', { currentPassword: 'pw' }],
    ['/auth/logout_others', undefined],
  ])('%s answers 401 without a session', async (url, body) => {
    const response = await post(url, body, false)

    expect(response.statusCode).toBe(401)
    expect(controller.changePassword).not.toHaveBeenCalled()
    expect(controller.changeEmail).not.toHaveBeenCalled()
    expect(controller.deleteAccount).not.toHaveBeenCalled()
    expect(controller.logoutOtherSessions).not.toHaveBeenCalled()
  })

  it('confirm_email_change does not: the link may be opened on another device', async () => {
    const response = await post('/auth/confirm_email_change', { token: 'abc' }, false)

    expect(response.statusCode).toBe(204)
    expect(controller.confirmEmailChange).toHaveBeenCalledOnce()
  })
})

describe('body validation', () => {
  it.each([
    [
      'a new password under 8 characters',
      '/auth/change_password',
      { ...PASSWORD, newPassword: 'short' },
    ],
    ['an empty current password', '/auth/change_password', { ...PASSWORD, currentPassword: '' }],
    ['an unknown language', '/auth/change_password', { ...PASSWORD, language: 'de' }],
    ['an invalid email', '/auth/change_email', { newEmail: 'not-an-email', currentPassword: 'pw' }],
    ['a missing password', '/auth/change_email', { newEmail: 'new@peerly.test' }],
    ['a missing token', '/auth/confirm_email_change', {}],
    ['a missing password', '/auth/delete_account', {}],
    ['an empty password', '/auth/delete_account', { currentPassword: '' }],
  ])('refuses %s on %s', async (_, url, body) => {
    const response = await post(url, body)

    expect(response.statusCode).toBe(400)
  })

  // Fastify's default validator strips fields the schema does not list
  it('drops unknown fields before the controller', async () => {
    const response = await post('/auth/change_password', { ...PASSWORD, admin: true })

    expect(response.statusCode).toBe(204)
    const request = vi.mocked(controller.changePassword).mock.calls[0][1] as { body: unknown }
    expect(request.body).toEqual(PASSWORD)
  })

  it.each([
    ['/auth/change_password', { ...PASSWORD, language: 'fr' }, 'changePassword'],
    [
      '/auth/change_email',
      { newEmail: 'new@peerly.test', currentPassword: 'pw', language: 'es' },
      'changeEmail',
    ],
    ['/auth/confirm_email_change', { token: 'abc', language: 'en' }, 'confirmEmailChange'],
    ['/auth/delete_account', { currentPassword: 'pw', language: 'fr' }, 'deleteAccount'],
  ] as const)('passes a valid body of %s to the controller', async (url, body, name) => {
    const response = await post(url, body)

    expect(response.statusCode).toBe(204)
    const request = vi.mocked(controller[name]).mock.calls[0][1] as { body: unknown }
    expect(request.body).toEqual(body)
  })
})
