import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import type { PublicUserSummary } from '../schema/users.ts'

const ONLINE_WINDOW_MS = 2 * 60 * 1000

type UserWithPresence = Omit<PublicUserSummary, 'isOnline'> & {
  lastSeenAt: Temporal.Instant | null
}

export function isUserOnline(lastSeenAt: Temporal.Instant | null) {
  if (!lastSeenAt) return false

  const elapsed = Temporal.Now.instant().epochMilliseconds
    - lastSeenAt.epochMilliseconds

  return elapsed <= ONLINE_WINDOW_MS
}

export function toPublicUserSummary(user: UserWithPresence): PublicUserSummary {
  return {
    id: user.id,
    username: user.username,
    login42: user.login42,
    avatar: user.avatar,
    isOnline: isUserOnline(user.lastSeenAt),
  }
}

export async function touchUserPresence(app: FastifyInstance, userId: number) {
  return app.prisma.orm.public.User
    .where({ id: userId })
    .update({ lastSeenAt: Temporal.Now.instant() })
}

export function currentPresenceTime() {
  return Temporal.Now.instant()
}
