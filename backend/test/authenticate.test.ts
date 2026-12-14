import Fastify from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import cookiePlugin from '../src/plugins/01-cookie.ts'
import jwtPlugin, { SESSION_COOKIE } from '../src/plugins/02-jwt.ts'

// app.authenticate: a valid JWT must also match the session stored on the user
const first = vi.fn()
const where = vi.fn(() => ({ select: () => ({ first }) }))

const app = Fastify()

beforeAll(async () => {
  app.decorate('config', { COOKIE_SECRET: 'cookie-secret', JWT_SECRET: 'jwt-secret' } as never)
  app.decorate('prisma', { orm: { public: { User: { where } } } } as never)
  await app.register(cookiePlugin)
  await app.register(jwtPlugin)
  app.get('/private', { onRequest: [app.authenticate] }, async (request) => ({
    id: request.user.id,
  }))
  app.get('/admin-only', { onRequest: [app.requireAdmin] }, async () => ({ ok: true }))
  await app.ready()
})

afterAll(() => app.close())

beforeEach(() => {
  first.mockReset()
  where.mockClear()
})

function sessionCookie() {
  const token = app.jwt.sign({
    id: 7,
    username: 'ada',
    email: 'ada@peerly.test',
    sessionToken: 'current',
  })
  return `${SESSION_COOKIE}=${app.signCookie(token)}`
}

describe('authenticate', () => {
  it('lets a valid token through when its session is still current', async () => {
    first.mockResolvedValueOnce({ id: 7 })

    const response = await app.inject({ url: '/private', headers: { cookie: sessionCookie() } })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ id: 7 })
    expect(where).toHaveBeenCalledWith({ id: 7, sessionToken: 'current' })
  })

  it('rejects a valid token whose session was revoked (logout, password change...)', async () => {
    first.mockResolvedValueOnce(null)

    const response = await app.inject({ url: '/private', headers: { cookie: sessionCookie() } })

    expect(response.statusCode).toBe(401)
  })

  it('rejects a request without a token, without querying the database', async () => {
    const response = await app.inject({ url: '/private' })

    expect(response.statusCode).toBe(401)
    expect(where).not.toHaveBeenCalled()
  })
})

describe('requireAdmin', () => {
  it('lets an ADMIN through', async () => {
    first.mockResolvedValueOnce({ id: 7 }).mockResolvedValueOnce({ role: 'ADMIN' })

    const response = await app.inject({ url: '/admin-only', headers: { cookie: sessionCookie() } })

    expect(response.statusCode).toBe(200)
  })

  it('answers 403 to a regular user', async () => {
    first.mockResolvedValueOnce({ id: 7 }).mockResolvedValueOnce({ role: 'USER' })

    const response = await app.inject({ url: '/admin-only', headers: { cookie: sessionCookie() } })

    expect(response.statusCode).toBe(403)
  })

  it('answers 401 without a session, before checking the role', async () => {
    const response = await app.inject({ url: '/admin-only' })

    expect(response.statusCode).toBe(401)
    expect(first).not.toHaveBeenCalled()
  })
})
