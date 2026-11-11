import type { FastifyInstance } from 'fastify'
import type { FriendRequestSummary } from '../schema/friends.ts'

export function createPairKey(firstUserId: number, secondUserId: number) {
  return [firstUserId, secondUserId].sort((first, second) => first - second).join(':')
}

export async function findFriendTarget(app: FastifyInstance, userId: number) {
  return app.prisma.orm.public.User.select('id').where({ id: userId }).first()
}

export async function findFriendshipByPairKey(app: FastifyInstance, pairKey: string) {
  return app.prisma.orm.public.Friendship.where({ pairKey }).first()
}

export async function createFriendRequest(
  app: FastifyInstance,
  requesterId: number,
  addresseeId: number,
): Promise<FriendRequestSummary> {
  return app.prisma.orm.public.Friendship
    .select('id', 'requesterId', 'addresseeId', 'status')
    .create({
      pairKey: createPairKey(requesterId, addresseeId),
      requesterId,
      addresseeId,
    })
}

export function isUniqueConstraintViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false
  }

  const details = error as Record<string, unknown>

  if (details.sqlState === '23505') {
    return true
  }

  return (
    isUniqueConstraintViolation(details.cause) ||
    isUniqueConstraintViolation(details.details)
  )
}
