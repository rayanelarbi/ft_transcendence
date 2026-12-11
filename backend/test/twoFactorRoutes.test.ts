import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as tfa from '../src/controller/twoFactor.ts'
import authRoutes from '../src/routes/auth/index.ts'

// Only the wiring of the two-factor routes: paths, session check and body validation
vi.mock('../src/controller/auth.ts')
vi.mock('../src/controller/twoFactor.ts')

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

const CONTROLLERS = ['getChallenge', 'sendEmailCode', 'verify', 'status', 'totpSetup', 'totpConfirm', 'enableEmail', 'disable'] as const

beforeEach(() => {
  vi.resetAllMocks()
  for (const name of CONTROLLERS)
    vi.mocked(tfa[name]).mockImplementation((async (_app: unknown, _req: unknown, rep: FastifyReply) => rep.code(204).send(null)) as never)
})

function request(method: 'GET' | 'POST', url: string, body?: object, signedIn = true) {
  return app.inject({
    method,
    url,
    headers: signedIn ? { 'x-test-user': 'ada' } : {},
    ...(body ? { payload: body } : {}),
  })
}

describe('settings routes need a session', () => {
  it.each([
    ['GET', '/auth/2fa', undefined],
    ['POST', '/auth/2fa/totp/setup', { currentPassword: 'pw' }],
    ['POST', '/auth/2fa/totp/confirm', { code: '123456' }],
    ['POST', '/auth/2fa/email/enable', { currentPassword: 'pw' }],
    ['POST', '/auth/2fa/disable', { method: 'totp', currentPassword: 'pw' }],
  ] as const)('%s %s answers 401 without one', async (method, url, body) => {
    const response = await request(method, url, body, false)

    expect(response.statusCode).toBe(401)
    for (const name of CONTROLLERS)
      expect(tfa[name]).not.toHaveBeenCalled()
  })
})

describe('sign-in routes work without a session (the challenge cookie stands for it)', () => {
  it.each([
    ['GET', '/auth/2fa/challenge', undefined, 'getChallenge'],
    ['POST', '/auth/2fa/email_code', { language: 'fr' }, 'sendEmailCode'],
    ['POST', '/auth/2fa/verify', { method: 'totp', code: '123456' }, 'verify'],
  ] as const)('%s %s', async (method, url, body, name) => {
    const response = await request(method, url, body, false)

    expect(response.statusCode).toBe(204)
    expect(tfa[name]).toHaveBeenCalledOnce()
  })
})

describe('body validation', () => {
  it.each([
    ['an unknown method', '/auth/2fa/verify', { method: 'sms', code: '123456' }],
    ['a code too short', '/auth/2fa/verify', { method: 'totp', code: '123' }],
    ['a missing code', '/auth/2fa/verify', { method: 'totp' }],
    ['a confirmation code that is not 6 digits', '/auth/2fa/totp/confirm', { code: '12345a' }],
    ['a missing password', '/auth/2fa/totp/setup', {}],
    ['a code that is not 6 digits', '/auth/2fa/verify', { method: 'totp', code: '12345a' }],
    ['an unknown method to disable', '/auth/2fa/disable', { method: 'backup', currentPassword: 'pw' }],
    ['an unknown language', '/auth/2fa/email_code', { language: 'de' }],
  ])('refuses %s on %s', async (_, url, body) => {
    const response = await request('POST', url, body)

    expect(response.statusCode).toBe(400)
  })
})
