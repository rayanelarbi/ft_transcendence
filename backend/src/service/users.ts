import type { FastifyInstance } from 'fastify'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { PublicUserProfile, PublicUserSummary } from '../schema/users.ts'
import { toPublicUserSummary } from './presence.ts'

export function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, '\\$&')
}

export async function searchUsers(
  app: FastifyInstance,
  currentUserId: number,
  query: string,
  page: number,
  limit: number,
): Promise<{ users: PublicUserSummary[]; total: number }> {
  const pattern = `%${escapeLikePattern(query.trim())}%`
  const matches = app.prisma.orm.public.User.where((user) =>
    and(
      user.id.neq(currentUserId),
      or(user.username.ilike(pattern), user.login42.ilike(pattern)),
    ),
  )

  const [matchingUsers, totals] = await Promise.all([
    matches
      .select('id', 'username', 'login42', 'avatar', 'lastSeenAt')
      .orderBy([(user) => user.username.asc(), (user) => user.id.asc()])
      .offset((page - 1) * limit)
      .limit(limit)
      .all(),
    matches.aggregate((aggregate) => ({ total: aggregate.count() })),
  ])

  return {
    users: matchingUsers.map(toPublicUserSummary),
    total: totals.total,
  }
}

export async function findUserByUsername(app: FastifyInstance, username: string) {
  return app.prisma.orm.public.User.where({ username }).first()
}

export async function getPublicUserProfile(
  app: FastifyInstance,
  userId: number,
): Promise<PublicUserProfile | null> {
  const user = await app.prisma.orm.public.User
    .select(
      'id',
      'username',
      'login42',
      'avatar',
      'firstName',
      'lastName',
      'lastSeenAt',
    )
    .where({ id: userId })
    .first()

  if (!user) {
    return null
  }

  return {
    ...toPublicUserSummary(user),
    firstName: user.firstName,
    lastName: user.lastName,
  }
}

export async function updateUsername(app: FastifyInstance, id: number, username: string) {
  return app.prisma.orm.public.User.where({ id }).update({ username })
}

export async function updateAvatar(app: FastifyInstance, id: number, avatar: string) {
  return app.prisma.orm.public.User.where({ id }).update({ avatar })
}
