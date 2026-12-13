import type { FastifyInstance } from 'fastify'
import { or } from '@prisma/orm-postgres/orm-client'
import { DEFAULT_AVATAR_URL, deleteCustomAvatar, deleteIntraAvatar } from './avatar.ts'
import { isUniqueConstraintViolation } from './friends.ts'
import { escapeLikePattern } from './users.ts'

export type UserRole = 'USER' | 'ADMIN'

// What an admin can change on another account. An empty first or last name clears it.
// Not the email, for now.
export type AdminUserChanges = {
  username?: string
  firstName?: string
  lastName?: string
  resetAvatar?: boolean
}

const ADMIN_USER_FIELDS = [
  'id',
  'username',
  'firstName',
  'lastName',
  'email',
  'login42',
  'avatar',
  'role',
  'emailVerified',
  'lastSeenAt',
] as const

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
  if (!parseAdminEmails(app.config.ADMIN_EMAILS).includes(email.toLowerCase())) return
  await app.prisma.orm.public.User.where({ email }).update({ role: 'ADMIN' })
}

export async function listUsers(app: FastifyInstance, query: string, page: number, limit: number) {
  const search = query.trim()
  const pattern = `%${escapeLikePattern(search)}%`
  const users = app.prisma.orm.public.User
  const matches = search
    ? users.where((user) =>
        or(user.username.ilike(pattern), user.email.ilike(pattern), user.login42.ilike(pattern)),
      )
    : users

  const [rows, totals] = await Promise.all([
    matches
      .select(...ADMIN_USER_FIELDS)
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

export type UpdateUserResult =
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof findAdminUser>>> }
  | { ok: false; reason: 'not_found' | 'username_taken' }

function findAdminUser(app: FastifyInstance, userId: number) {
  return app.prisma.orm.public.User.where({ id: userId })
    .select(...ADMIN_USER_FIELDS)
    .first()
}

// Edits another account from the admin panel. The JWT keeps the old username until
// the session token is renewed (15 min at most).
export async function updateUser(
  app: FastifyInstance,
  userId: number,
  changes: AdminUserChanges,
): Promise<UpdateUserResult> {
  const users = app.prisma.orm.public.User
  const user = await users.where({ id: userId }).select('id', 'avatar').first()
  if (!user) return { ok: false, reason: 'not_found' }

  const { username, firstName, lastName, resetAvatar } = changes
  if (username !== undefined) {
    const owner = await users.where({ username }).select('id').first()
    if (owner && owner.id !== userId) return { ok: false, reason: 'username_taken' }
  }

  const update = {
    ...(username !== undefined && { username }),
    ...(firstName !== undefined && { firstName: firstName.trim() || null }),
    ...(lastName !== undefined && { lastName: lastName.trim() || null }),
    ...(resetAvatar && { avatar: DEFAULT_AVATAR_URL }),
  }
  // { resetAvatar: false } alone passes the schema but changes nothing
  if (Object.keys(update).length > 0) {
    try {
      await users.where({ id: userId }).update(update)
    } catch (error) {
      if (username !== undefined && isUniqueConstraintViolation(error))
        return { ok: false, reason: 'username_taken' }
      throw error
    }
  }
  // The files go once the account no longer points to them
  if (resetAvatar) {
    await deleteCustomAvatar(user.avatar)
    await deleteIntraAvatar(user.avatar)
  }

  const updated = await findAdminUser(app, userId)
  return updated ? { ok: true, user: updated } : { ok: false, reason: 'not_found' }
}
