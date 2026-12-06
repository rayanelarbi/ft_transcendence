import type { FastifyInstance } from 'fastify'
import type {
  AcceptedFriendship,
  FriendRequestSummary,
  PendingFriendRequest,
} from '../schema/friends.ts'
import { toPublicUserSummary } from './presence.ts'

function requireRelatedUser<User>(user: User | null, friendshipId: number): User {
  if (!user) {
    throw new Error(`Friendship ${friendshipId} references a missing user`)
  }

  return user
}

export function createPairKey(firstUserId: number, secondUserId: number) {
  return [firstUserId, secondUserId].sort((first, second) => first - second).join(':')
}

export async function findFriendTarget(app: FastifyInstance, userId: number) {
  return app.prisma.orm.public.User.select('id').where({ id: userId }).first()
}

export async function findFriendshipByPairKey(app: FastifyInstance, pairKey: string) {
  return app.prisma.orm.public.Friendship.where({ pairKey }).first()
}

export async function findFriendshipById(app: FastifyInstance, friendshipId: number) {
  return app.prisma.orm.public.Friendship
    .select('id', 'requesterId', 'addresseeId', 'status')
    .where({ id: friendshipId })
    .first()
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

export async function acceptFriendRequest(
  app: FastifyInstance,
  requestId: number,
): Promise<FriendRequestSummary | null> {
  return app.prisma.orm.public.Friendship
    .select('id', 'requesterId', 'addresseeId', 'status')
    .where({ id: requestId })
    .update({ status: 'ACCEPTED' })
}

export async function deleteFriendship(
  app: FastifyInstance,
  friendshipId: number,
) {
  return app.prisma.orm.public.Friendship
    .where({ id: friendshipId })
    .delete()
}

export async function listAcceptedFriends(
  app: FastifyInstance,
  userId: number,
): Promise<AcceptedFriendship[]> {
  const [requestedFriendships, receivedFriendships] = await Promise.all([
    app.prisma.orm.public.Friendship
      .where({ requesterId: userId, status: 'ACCEPTED' })
      .select('id', 'updatedAt')
      .include('addressee', (users) =>
        users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
      )
      .all(),
    app.prisma.orm.public.Friendship
      .where({ addresseeId: userId, status: 'ACCEPTED' })
      .select('id', 'updatedAt')
      .include('requester', (users) =>
        users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
      )
      .all(),
  ])

  return [
    ...requestedFriendships.map((friendship) => ({
      id: friendship.id,
      since: friendship.updatedAt.toString(),
      user: toPublicUserSummary(
        requireRelatedUser(friendship.addressee, friendship.id),
      ),
    })),
    ...receivedFriendships.map((friendship) => ({
      id: friendship.id,
      since: friendship.updatedAt.toString(),
      user: toPublicUserSummary(
        requireRelatedUser(friendship.requester, friendship.id),
      ),
    })),
  ].sort((first, second) => second.since.localeCompare(first.since))
}

export async function listPendingFriendRequests(
  app: FastifyInstance,
  userId: number,
): Promise<{ incoming: PendingFriendRequest[]; outgoing: PendingFriendRequest[] }> {
  const [receivedRequests, sentRequests] = await Promise.all([
    app.prisma.orm.public.Friendship
      .where({ addresseeId: userId, status: 'PENDING' })
      .select('id', 'createdAt')
      .include('requester', (users) =>
        users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
      )
      .orderBy((request) => request.createdAt.desc())
      .all(),
    app.prisma.orm.public.Friendship
      .where({ requesterId: userId, status: 'PENDING' })
      .select('id', 'createdAt')
      .include('addressee', (users) =>
        users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
      )
      .orderBy((request) => request.createdAt.desc())
      .all(),
  ])

  return {
    incoming: receivedRequests.map((request) => ({
      id: request.id,
      status: 'PENDING',
      createdAt: request.createdAt.toString(),
      user: toPublicUserSummary(
        requireRelatedUser(request.requester, request.id),
      ),
    })),
    outgoing: sentRequests.map((request) => ({
      id: request.id,
      status: 'PENDING',
      createdAt: request.createdAt.toString(),
      user: toPublicUserSummary(
        requireRelatedUser(request.addressee, request.id),
      ),
    })),
  }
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
