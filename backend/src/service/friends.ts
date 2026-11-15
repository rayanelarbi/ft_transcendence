import type { FastifyInstance } from 'fastify'
import type {
  FriendRequestSummary,
  PendingFriendRequest,
} from '../schema/friends.ts'

function requireRelatedUser<User>(user: User | null, requestId: number): User {
  if (!user) {
    throw new Error(`Friend request ${requestId} references a missing user`)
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

export async function findFriendRequestById(app: FastifyInstance, requestId: number) {
  return app.prisma.orm.public.Friendship
    .select('id', 'requesterId', 'addresseeId', 'status')
    .where({ id: requestId })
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

export async function deleteFriendRequest(
  app: FastifyInstance,
  requestId: number,
) {
  return app.prisma.orm.public.Friendship
    .where({ id: requestId })
    .delete()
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
        users.select('id', 'username', 'login42', 'avatar'),
      )
      .orderBy((request) => request.createdAt.desc())
      .all(),
    app.prisma.orm.public.Friendship
      .where({ requesterId: userId, status: 'PENDING' })
      .select('id', 'createdAt')
      .include('addressee', (users) =>
        users.select('id', 'username', 'login42', 'avatar'),
      )
      .orderBy((request) => request.createdAt.desc())
      .all(),
  ])

  return {
    incoming: receivedRequests.map((request) => ({
      id: request.id,
      status: 'PENDING',
      createdAt: request.createdAt.toString(),
      user: requireRelatedUser(request.requester, request.id),
    })),
    outgoing: sentRequests.map((request) => ({
      id: request.id,
      status: 'PENDING',
      createdAt: request.createdAt.toString(),
      user: requireRelatedUser(request.addressee, request.id),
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
