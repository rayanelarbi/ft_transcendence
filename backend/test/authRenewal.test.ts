import Fastify from 'fastify'
import bcrypt from 'bcrypt'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import cookiePlugin from '../src/plugins/01-cookie.ts'
import jwtPlugin, { SESSION_COOKIE, SESSION_TTL_SECONDS } from '../src/plugins/02-jwt.ts'
import authRoutes from '../src/routes/auth/index.ts'
import { hashToken } from '../src/service/token.ts'

const app = Fastify()
const where = vi.fn()
const update = vi.fn()
const first = vi.fn()
const user = { id: 7, email: 'ada@peerly.test', username: 'ada' }

beforeAll(async () => {
  app.decorate('config', { COOKIE_SECRET: 'cookie-secret', JWT_SECRET: 'jwt-secret' } as never)
  app.decorate('prisma', { orm: { public: { User: { where } } } } as never)
  await app.register(cookiePlugin)
  await app.register(jwtPlugin)
  await app.register(authRoutes, { prefix: '/auth' })
  await app.ready()
})

afterAll(() => app.close())

beforeEach(() => {
  vi.resetAllMocks()
  where.mockReturnValue({ first, update })
})

it('rejects invalid login credentials as a form outcome and issues no cookies', async () => {
  first.mockResolvedValueOnce({ ...user, password: await bcrypt.hash('correct-password', 4) })
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email: user.email, password: 'bad-password' },
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ status: 'invalid_credentials' })
  expect(response.cookies).toHaveLength(0)
  expect(update).not.toHaveBeenCalled()
})

it('updates the expiry hint when rotating the refresh token and keeps both credentials HttpOnly', async () => {
  update.mockResolvedValueOnce(user)
  const response = await app.inject({
    method: 'POST',
    url: '/auth/refresh',
    headers: { cookie: 'refreshToken42=old-token' },
  })

  expect(response.statusCode).toBe(204)
  expect(where).toHaveBeenCalledWith({ sessionToken: hashToken('old-token') })
  expect(update).toHaveBeenCalledTimes(1)
  expect(response.cookies.find((cookie) => cookie.name === SESSION_COOKIE)).toMatchObject({
    httpOnly: true,
    maxAge: SESSION_TTL_SECONDS,
  })
  expect(response.cookies.find((cookie) => cookie.name === 'refreshToken42')).toMatchObject({
    httpOnly: true,
  })
  const expiry = response.cookies.find((cookie) => cookie.name === 'peerlyAccessExpiresAt')
  expect(expiry?.httpOnly).toBeFalsy()
  expect(Number(expiry?.value)).toBeGreaterThan(
    Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS - 5,
  )
})

it('rejects a stale refresh token without overwriting cookies from a concurrent refresh', async () => {
  update.mockResolvedValueOnce(null)
  const response = await app.inject({
    method: 'POST',
    url: '/auth/refresh',
    headers: { cookie: 'refreshToken42=old-token' },
  })

  expect(response.statusCode).toBe(401)
  expect(response.cookies).toHaveLength(0)
})
