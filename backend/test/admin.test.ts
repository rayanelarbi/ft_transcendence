import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import adminRoutes from '../src/routes/admin/index.ts'
import * as adminService from '../src/service/admin.ts'
import * as authService from '../src/service/auth.ts'
import * as authController from '../src/controller/auth.ts'

// Wiring of /admin: access check, self-protection and validation. The queries are mocked.
vi.mock('../src/service/admin.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof adminService>()),
  listUsers: vi.fn(),
  setUserRole: vi.fn(),
  revokeUserSession: vi.fn(),
}))
vi.mock('../src/service/auth.ts', () => ({ deleteAccount: vi.fn() }))
vi.mock('../src/controller/auth.ts', () => ({ cleanUpDeletedAccount: vi.fn() }))

const app = Fastify()
const ADMIN_ID = 1

beforeAll(async () => {
  // Stands in for plugins/02-jwt.ts: x-test-role picks the caller
  app.decorate('requireAdmin', async (request: FastifyRequest, reply: FastifyReply) => {
    const role = request.headers['x-test-role']
    if (!role) {
      await reply.code(401).send({ error: 'Unauthorized' })
      return
    }
    if (role !== 'ADMIN') {
      await reply.code(403).send({ error: 'Forbidden' })
      return
    }
    request.user = {
      id: ADMIN_ID,
      username: 'admin',
      email: 'admin@peerly.test',
      sessionToken: 's',
    }
  })
  await app.register(adminRoutes, { prefix: '/admin' })
  await app.ready()
})

afterAll(() => app.close())
beforeEach(() => vi.clearAllMocks())

const asAdmin = { 'x-test-role': 'ADMIN' }

describe('access', () => {
  it('answers 401 without a session and 403 for a regular user', async () => {
    expect((await app.inject({ url: '/admin/check' })).statusCode).toBe(401)
    expect(
      (await app.inject({ url: '/admin/users', headers: { 'x-test-role': 'USER' } })).statusCode,
    ).toBe(403)
    expect(adminService.listUsers).not.toHaveBeenCalled()
  })

  it('/admin/check answers 204 to an admin', async () => {
    expect((await app.inject({ url: '/admin/check', headers: asAdmin })).statusCode).toBe(204)
  })
})

describe('GET /admin/users', () => {
  it('passes the search and pagination, with defaults', async () => {
    vi.mocked(adminService.listUsers).mockResolvedValue({ users: [], total: 0 } as never)

    await app.inject({ url: '/admin/users', headers: asAdmin })
    await app.inject({ url: '/admin/users?q=ali&page=3&limit=5', headers: asAdmin })

    expect(adminService.listUsers).toHaveBeenNthCalledWith(1, expect.anything(), '', 1, 20)
    expect(adminService.listUsers).toHaveBeenNthCalledWith(2, expect.anything(), 'ali', 3, 5)
  })
})

describe('actions on an account', () => {
  it('changes the role of another user', async () => {
    vi.mocked(adminService.setUserRole).mockResolvedValue({ id: 2, role: 'ADMIN' } as never)

    const response = await app.inject({
      method: 'PATCH',
      url: '/admin/users/2/role',
      headers: asAdmin,
      payload: { role: 'ADMIN' },
    })

    expect(response.statusCode).toBe(200)
    expect(adminService.setUserRole).toHaveBeenCalledWith(expect.anything(), 2, 'ADMIN')
  })

  it('rejects an unknown role', async () => {
    const response = await app.inject({
      method: 'PATCH',
      url: '/admin/users/2/role',
      headers: asAdmin,
      payload: { role: 'ROOT' },
    })

    expect(response.statusCode).toBe(400)
    expect(adminService.setUserRole).not.toHaveBeenCalled()
  })

  it.each([
    ['PATCH', `/admin/users/${ADMIN_ID}/role`, { role: 'USER' }],
    ['POST', `/admin/users/${ADMIN_ID}/revoke`, undefined],
    ['DELETE', `/admin/users/${ADMIN_ID}`, undefined],
  ] as const)("refuses %s %s on the admin's own account", async (method, url, payload) => {
    const response = await app.inject({
      method,
      url,
      headers: asAdmin,
      ...(payload ? { payload } : {}),
    })

    expect(response.statusCode).toBe(400)
    expect(adminService.setUserRole).not.toHaveBeenCalled()
    expect(adminService.revokeUserSession).not.toHaveBeenCalled()
    expect(authService.deleteAccount).not.toHaveBeenCalled()
  })

  it('answers 404 for an unknown user', async () => {
    vi.mocked(adminService.revokeUserSession).mockResolvedValue(null as never)

    const response = await app.inject({
      method: 'POST',
      url: '/admin/users/99/revoke',
      headers: asAdmin,
    })

    expect(response.statusCode).toBe(404)
  })

  it('deletes another account without a session check, then cleans up', async () => {
    const result = { user: { avatar: 'a.png' }, sharedConversationIds: [4] }
    vi.mocked(authService.deleteAccount).mockResolvedValue(result as never)

    const response = await app.inject({ method: 'DELETE', url: '/admin/users/2', headers: asAdmin })

    expect(response.statusCode).toBe(200)
    expect(authService.deleteAccount).toHaveBeenCalledWith(expect.anything(), 2)
    expect(authController.cleanUpDeletedAccount).toHaveBeenCalledWith(expect.anything(), 2, result)
  })
})

describe('parseAdminEmails', () => {
  it('splits, trims, lowercases and drops empty entries', () => {
    expect(adminService.parseAdminEmails(' Ada@Peerly.test, ,bob@peerly.test,')).toEqual([
      'ada@peerly.test',
      'bob@peerly.test',
    ])
    expect(adminService.parseAdminEmails('')).toEqual([])
  })
})
