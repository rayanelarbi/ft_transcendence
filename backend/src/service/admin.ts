import type { FastifyInstance } from 'fastify'
import { or } from '@prisma/orm-postgres/orm-client'
import { escapeLikePattern } from './users.ts'

export type UserRole = 'USER' | 'ADMIN'

// ADMIN_EMAILS="a@x.fr, b@y.fr" -> ['a@x.fr', 'b@y.fr'], case-insensitive
export function parseAdminEmails(value: string) {
  return value
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0)
}

// Called on every sign-in: an account listed in ADMIN_EMAILS becomes ADMIN.
// It is never demoted here, so a role given from the admin panel is kept.
export async function promoteConfiguredAdmin(app: FastifyInstance, email: string) {
  if (!parseAdminEmails(app.config.ADMIN_EMAILS).includes(email.toLowerCase()))
    return
  await app.prisma.orm.public.User.where({ email }).update({ role: 'ADMIN' })
}

export async function listUsers(app: FastifyInstance, query: string, page: number, limit: number) {
  const search = query.trim()
  const pattern = `%${escapeLikePattern(search)}%`
  const users = app.prisma.orm.public.User
  const matches = search
    ? users.where((user) => or(user.username.ilike(pattern), user.email.ilike(pattern), user.login42.ilike(pattern)))
    : users

  const [rows, totals] = await Promise.all([
    matches
      .select('id', 'username', 'email', 'login42', 'avatar', 'role', 'emailVerified', 'lastSeenAt')
      .orderBy([(user) => user.id.asc()])
      .offset((page - 1) * limit)
      .limit(limit)
      .all(),
    matches.aggregate((aggregate) => ({ total: aggregate.count() })),
  ])
  return { users: rows, total: totals.total }
}

export async function setUserRole(app: FastifyInstance, userId: number, role: UserRole) {
  return app.prisma.orm.public.User.where({ id: userId }).update({ role })
}

// Signs the user out everywhere: the JWT and refresh token no longer match the session
// (see authenticate), and the open sockets close at their next session check.
export async function revokeUserSession(app: FastifyInstance, userId: number) {
  return app.prisma.orm.public.User.where({ id: userId }).update({
    sessionToken: crypto.randomUUID(),
    lastSeenAt: null,
  })
}
