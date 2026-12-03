import type { FastifyInstance } from 'fastify'
import type { BlockedUser } from '../schema/blocks.ts'
import { createPairKey } from './friends.ts'
import { toPublicUserSummary } from './presence.ts'

// Unlike createPairKey, the order matters: "A blocks B" and "B blocks A"
// are two different rows.
export function createBlockKey(blockerId: number, blockedId: number) {
  return `${blockerId}:${blockedId}`
}

export async function findBlock(
  app: FastifyInstance,
  blockerId: number,
  blockedId: number,
) {
  return app.prisma.orm.public.Block
    .select('id')
    .where({ blockKey: createBlockKey(blockerId, blockedId) })
    .first()
}

// Blocking also ends the friendship between the two users, or the pending
// request in either direction.
export async function blockUser(
  app: FastifyInstance,
  blockerId: number,
  blockedId: number,
) {
  return app.prisma.transaction(async (tx) => {
    const block = await tx.orm.public.Block
      .select('id')
      .create({
        blockKey: createBlockKey(blockerId, blockedId),
        blockerId,
        blockedId,
      })

    await tx.orm.public.Friendship
      .where({ pairKey: createPairKey(blockerId, blockedId) })
      .delete()

    return block
  })
}

// Returns true when a block was removed.
export async function unblockUser(
  app: FastifyInstance,
  blockerId: number,
  blockedId: number,
) {
  const block = await findBlock(app, blockerId, blockedId)
  if (!block) return false

  await app.prisma.orm.public.Block.where({ id: block.id }).delete()
  return true
}

export async function listBlockedUsers(
  app: FastifyInstance,
  blockerId: number,
): Promise<BlockedUser[]> {
  const blocks = await app.prisma.orm.public.Block
    .where({ blockerId })
    .select('id', 'createdAt')
    .include('blocked', (users) =>
      users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
    )
    .orderBy((block) => block.createdAt.desc())
    .all()

  return blocks.flatMap((block) => block.blocked
    ? [{
        blockedAt: block.createdAt.toString(),
        user: toPublicUserSummary(block.blocked),
      }]
    : [])
}

// True when one of the two users blocked the other. Used for direct messages,
// where a block in either direction stops the conversation.
export async function isBlockedEitherWay(
  app: FastifyInstance,
  firstUserId: number,
  secondUserId: number,
) {
  const [first, second] = await Promise.all([
    findBlock(app, firstUserId, secondUserId),
    findBlock(app, secondUserId, firstUserId),
  ])

  return Boolean(first || second)
}

// Ids of the users this user blocked (whose messages they should not see).
export async function blockedIdsOf(app: FastifyInstance, blockerId: number) {
  const rows = await app.prisma.orm.public.Block
    .where({ blockerId })
    .select('blockedId')
    .all()

  return new Set(rows.map((row) => row.blockedId))
}

// Ids of the users who blocked this user.
export async function blockerIdsOf(app: FastifyInstance, blockedId: number) {
  const rows = await app.prisma.orm.public.Block
    .where({ blockedId })
    .select('blockerId')
    .all()

  return new Set(rows.map((row) => row.blockerId))
}
