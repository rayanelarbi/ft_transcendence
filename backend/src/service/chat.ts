import { fastify, type FastifyInstance } from 'fastify'
import { and, or } from '@prisma/orm-postgres/orm-client'
import { Temporal } from 'temporal-polyfill'
import type {
  ChatMessage,
  ConversationMemberSummary,
  ConversationRole,
  ConversationSummary,
} from '../schema/chat.ts'
import { blockedIdsOf, blockerIdsOf } from './blocks.ts'
import { createPairKey, isUniqueConstraintViolation } from './friends.ts'
import { toPublicUserSummary } from './presence.ts'
import { createNotifications } from './notifications.ts'

//////// Pure helpers ////////

export function createMemberKey(conversationId: number, userId: number) {
  return `${conversationId}:${userId}`
}

export type ConversationPlan =
  | { kind: 'dm'; otherUserId: number }
  | { kind: 'group'; memberIds: number[] }
  | { kind: 'invalid'; reason: 'self' | 'empty' }

// One other user and no name: a direct message. Anything else: a group.
export function planConversation(
  currentUserId: number,
  userIds: number[],
  name?: string,
): ConversationPlan {
  const memberIds = [...new Set(userIds)]

  if (memberIds.length === 0) return { kind: 'invalid', reason: 'empty' }
  if (memberIds.includes(currentUserId)) return { kind: 'invalid', reason: 'self' }
  if (memberIds.length === 1 && name === undefined) {
    return { kind: 'dm', otherUserId: memberIds[0] }
  }

  return { kind: 'group', memberIds }
}

// The member who becomes owner when the owner leaves: the one who joined first.
export function pickNextOwner<Member extends { id: number; joinedAt: Temporal.Instant }>(
  members: Member[],
): Member | null {
  let next: Member | null = null

  for (const member of members) {
    if (
      !next
      || Temporal.Instant.compare(member.joinedAt, next.joinedAt) < 0
      || (member.joinedAt.equals(next.joinedAt) && member.id < next.id)
    ) {
      next = member
    }
  }

  return next
}

// Users of `userIds` with a block, in either direction, with the current user.
export function findBlockConflicts(
  userIds: number[],
  blockedByMe: Set<number>,
  blockingMe: Set<number>,
) {
  return userIds.filter((id) => blockedByMe.has(id) || blockingMe.has(id))
}

// Users of `requested` who are not members yet, each once.
export function newMemberIds(current: Set<number>, requested: number[]) {
  return [...new Set(requested)].filter((id) => !current.has(id))
}

// Whether a block, in either direction, stands between the viewer and the other
// user of a direct message. A group is never blocked as a whole.
export function isDmBlocked(
  isGroup: boolean,
  memberIds: number[],
  viewerId: number,
  blockedByViewer: Set<number>,
  blockingViewer: Set<number>,
) {
  if (isGroup) return false

  return memberIds.some((id) =>
    id !== viewerId && (blockedByViewer.has(id) || blockingViewer.has(id)))
}

// Newest first, for conversation lists.
export function compareConversations(
  first: Pick<ConversationSummary, 'id' | 'createdAt' | 'lastMessageAt'>,
  second: Pick<ConversationSummary, 'id' | 'createdAt' | 'lastMessageAt'>,
) {
  const firstActivity = first.lastMessageAt ?? first.createdAt
  const secondActivity = second.lastMessageAt ?? second.createdAt

  // Compared as dates: as text, "10:00:00Z" would sort after "10:00:00.5Z"
  return Date.parse(secondActivity) - Date.parse(firstActivity) || second.id - first.id
}

type MessageRow = {
  id: number
  conversationId: number
  senderId: number
  content: string
  createdAt: Temporal.Instant
  sender: { username: string } | null
}

export function toChatMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    // Messages go with their sender's account (ON DELETE CASCADE): never empty in practice
    senderName: row.sender?.username ?? '',
    content: row.content,
    createdAt: row.createdAt.toString(),
  }
}

// notIn needs at least one value; ids start at 1, so 0 matches nobody.
function hiddenSenders(blockedByViewer: Set<number>) {
  return blockedByViewer.size > 0 ? [...blockedByViewer] : [0]
}

//////// Reads ////////

export async function findMembership(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  return app.prisma.orm.public.ConversationMember
    .select('id', 'role', 'lastReadAt')
    .where({ memberKey: createMemberKey(conversationId, userId) })
    .first()
}

export async function findConversation(app: FastifyInstance, conversationId: number) {
  return app.prisma.orm.public.Conversation
    .select('id', 'isGroup', 'name')
    .where({ id: conversationId })
    .first()
}

export async function listMemberIds(app: FastifyInstance, conversationId: number) {
  const members = await app.prisma.orm.public.ConversationMember
    .where({ conversationId })
    .select('userId')
    .all()

  return members.map((member) => member.userId)
}

// The direct message between the two users, if they have one.
export async function findDmId(app: FastifyInstance, firstUserId: number, secondUserId: number) {
  const conversation = await app.prisma.orm.public.Conversation
    .select('id')
    .where({ dmKey: createPairKey(firstUserId, secondUserId) })
    .first()

  return conversation?.id ?? null
}

// The other user of a direct message, or null for a group.
export async function findDmPartnerId(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  const memberIds = await listMemberIds(app, conversationId)
  return memberIds.find((id) => id !== userId) ?? null
}

// Unread messages of the viewer in each conversation, in one grouped query:
// messages from others (not blocked) sent after the viewer's read time there.
// Conversations without unread messages are missing from the map.
async function countUnread(
  app: FastifyInstance,
  viewerId: number,
  reads: { conversationId: number; lastReadAt: Temporal.Instant | null }[],
  hidden: number[],
) {
  if (reads.length === 0) return new Map<number, number>()

  const rows = await app.prisma.orm.public.Message
    .where((message) => message.senderId.neq(viewerId))
    .where((message) => message.senderId.notIn(hidden))
    .where((message) => or(...reads.map(({ conversationId, lastReadAt }) => lastReadAt
      ? and(message.conversationId.eq(conversationId), message.createdAt.gt(lastReadAt))
      : message.conversationId.eq(conversationId))))
    .groupBy('conversationId')
    .aggregate((aggregate) => ({ total: aggregate.count() }))

  return new Map(rows.map((row) => [row.conversationId, row.total]))
}

// The conversations of `viewerId` among `conversationIds`, as the viewer sees them.
async function buildSummaries(
  app: FastifyInstance,
  viewerId: number,
  conversationIds: number[],
): Promise<ConversationSummary[]> {
  if (conversationIds.length === 0) return []

  const [blockedByViewer, blockingViewer] = await Promise.all([
    blockedIdsOf(app, viewerId),
    blockerIdsOf(app, viewerId),
  ])
  const hidden = hiddenSenders(blockedByViewer)

  const conversations = await app.prisma.orm.public.Conversation
    .where((conversation) => conversation.id.in(conversationIds))
    .select('id', 'isGroup', 'name', 'createdAt')
    .include('members', (members) =>
      members
        .select('id', 'userId', 'role', 'joinedAt', 'lastReadAt')
        .orderBy([(member) => member.joinedAt.asc(), (member) => member.id.asc()])
        .include('user', (users) =>
          users.select('id', 'username', 'login42', 'avatar', 'lastSeenAt'),
        ),
    )
    .include('messages', (messages) =>
      messages
        .where((message) => message.senderId.notIn(hidden))
        .select('id', 'conversationId', 'senderId', 'content', 'createdAt')
        .orderBy((message) => message.id.desc())
        .limit(1)
        .include('sender', (users) => users.select('username')),
    )
    .all()

  const unread = await countUnread(
    app,
    viewerId,
    conversations.map((conversation) => ({
      conversationId: conversation.id,
      lastReadAt: conversation.members.find((member) => member.userId === viewerId)?.lastReadAt ?? null,
    })),
    hidden,
  )

  const summaries = conversations.map((conversation) => {
    const members: ConversationMemberSummary[] = conversation.members.flatMap((member) =>
      member.user
        ? [{
            ...toPublicUserSummary(member.user),
            role: member.role as ConversationRole,
            lastReadAt: member.lastReadAt?.toString() ?? null,
          }]
        : [])
    const lastMessage = conversation.messages[0] ? toChatMessage(conversation.messages[0]) : null

    return {
      id: conversation.id,
      isGroup: conversation.isGroup,
      name: conversation.name,
      createdAt: conversation.createdAt.toString(),
      // The last message the viewer sees: messages of users they blocked
      // neither move the conversation up nor change its time
      lastMessageAt: lastMessage?.createdAt ?? null,
      members,
      lastMessage,
      unreadCount: unread.get(conversation.id) ?? 0,
      isBlocked: isDmBlocked(
        conversation.isGroup,
        conversation.members.map((member) => member.userId),
        viewerId,
        blockedByViewer,
        blockingViewer,
      ),
    }
  })

  return summaries.sort(compareConversations)
}

export async function listConversations(app: FastifyInstance, userId: number) {
  const memberships = await app.prisma.orm.public.ConversationMember
    .where({ userId })
    .select('conversationId')
    .all()

  return buildSummaries(app, userId, memberships.map((member) => member.conversationId))
}

export async function getConversationSummary(
  app: FastifyInstance,
  conversationId: number,
  viewerId: number,
) {
  const [summary] = await buildSummaries(app, viewerId, [conversationId])
  return summary ?? null
}

// Messages oldest first, `limit` at most, older than message `before` when given.
// Messages of users the viewer blocked are left out.
export async function listMessages(
  app: FastifyInstance,
  conversationId: number,
  viewerId: number,
  options: { before?: number; limit: number },
): Promise<{ messages: ChatMessage[]; hasMore: boolean }> {
  const hidden = hiddenSenders(await blockedIdsOf(app, viewerId))
  const visible = app.prisma.orm.public.Message
    .where({ conversationId })
    .where((message) => message.senderId.notIn(hidden))
    .select('id', 'conversationId', 'senderId', 'content', 'createdAt')
    .include('sender', (users) => users.select('username'))
    .orderBy((message) => message.id.desc())

  const { before } = options
  // One more row than asked tells whether an older page exists
  const page = before !== undefined
    ? visible.where((message) => message.id.lt(before)).limit(options.limit + 1)
    : visible.limit(options.limit + 1)

  const rows = await page.all()
  const hasMore = rows.length > options.limit

  return {
    messages: rows.slice(0, options.limit).reverse().map(toChatMessage),
    hasMore,
  }
}

// Ids, among `userIds`, of users that exist.
export async function findExistingUserIds(app: FastifyInstance, userIds: number[]) {
  if (userIds.length === 0) return []

  const users = await app.prisma.orm.public.User
    .where((user) => user.id.in(userIds))
    .select('id')
    .all()

  return users.map((user) => user.id)
}

// Users of `userIds` the current user blocked, or who blocked the current user.
export async function findBlockedAmong(
  app: FastifyInstance,
  currentUserId: number,
  userIds: number[],
) {
  const [blockedByMe, blockingMe] = await Promise.all([
    blockedIdsOf(app, currentUserId),
    blockerIdsOf(app, currentUserId),
  ])

  return findBlockConflicts(userIds, blockedByMe, blockingMe)
}

//////// Writes ////////

// Returns the direct message between the two users, creating it if needed.
export async function getOrCreateDm(
  app: FastifyInstance,
  currentUserId: number,
  otherUserId: number,
): Promise<{ conversationId: number; created: boolean }> {
  const dmKey = createPairKey(currentUserId, otherUserId)
  const existing = await app.prisma.orm.public.Conversation
    .select('id')
    .where({ dmKey })
    .first()

  if (existing) return { conversationId: existing.id, created: false }

  try {
    const conversationId = await app.prisma.transaction(async (tx) => {
      const conversation = await tx.orm.public.Conversation
        .select('id')
        .create({ isGroup: false, dmKey })

      for (const userId of [currentUserId, otherUserId]) {
        await tx.orm.public.ConversationMember.create({
          memberKey: createMemberKey(conversation.id, userId),
          conversationId: conversation.id,
          userId,
          role: 'MEMBER',
        })
      }

      return conversation.id
    })

    return { conversationId, created: true }
  } catch (error: unknown) {
    // Both users opened the conversation at the same time: use the other one
    if (!isUniqueConstraintViolation(error)) throw error

    const conversation = await app.prisma.orm.public.Conversation
      .select('id')
      .where({ dmKey })
      .first()
    if (!conversation) throw error

    return { conversationId: conversation.id, created: false }
  }
}

export async function createGroup(
  app: FastifyInstance,
  ownerId: number,
  memberIds: number[],
  name: string | null,
) {
  const conversationId = await app.prisma.transaction(async (tx) => {
    const conversation = await tx.orm.public.Conversation
      .select('id')
      .create({ isGroup: true, name })

    await tx.orm.public.ConversationMember.create({
      memberKey: createMemberKey(conversation.id, ownerId),
      conversationId: conversation.id,
      userId: ownerId,
      role: 'OWNER',
    })

    for (const userId of memberIds) {
      await tx.orm.public.ConversationMember.create({
        memberKey: createMemberKey(conversation.id, userId),
        conversationId: conversation.id,
        userId,
        role: 'MEMBER',
      })
    }

    return conversation.id
  })

  await createNotifications(app, memberIds, {
    actorId: ownerId,
    type: 'CHAT_GROUP_CREATED',
    resourceType: 'chat',
    resourceId: conversationId,
  })
  return conversationId
}

export async function renameConversation(
  app: FastifyInstance,
  conversationId: number,
  name: string,
) {
  return app.prisma.orm.public.Conversation
    .where({ id: conversationId })
    .update({ name })
}

// Saves the message and marks the conversation read for its sender.
export async function createMessage(
  app: FastifyInstance,
  conversationId: number,
  sender: { id: number; username: string },
  content: string,
): Promise<ChatMessage> {
  const senderId = sender.id
  const message = await app.prisma.transaction(async (tx) => {
    const created = await tx.orm.public.Message
      .select('id', 'conversationId', 'senderId', 'content', 'createdAt')
      .create({ conversationId, senderId, content })

    await tx.orm.public.Conversation
      .where({ id: conversationId })
      .update({ lastMessageAt: created.createdAt })

    await tx.orm.public.ConversationMember
      .where({ memberKey: createMemberKey(conversationId, senderId) })
      .update({ lastReadAt: created.createdAt })

    return created
  })

  return toChatMessage({ ...message, sender: { username: sender.username } })
}

// Returns the new read time, as an ISO string.
export async function markConversationRead(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  const lastReadAt = Temporal.Now.instant()

  await app.prisma.orm.public.ConversationMember
    .where({ memberKey: createMemberKey(conversationId, userId) })
    .update({ lastReadAt })

  return lastReadAt.toString()
}

// Adds the users who are not members yet, unless the group would then hold more
// than `maxMembers`. The count and the inserts happen under a lock on the
// conversation, so two owners' tabs adding at once cannot overfill it.
export async function addMembers(
  app: FastifyInstance,
  conversationId: number,
  userIds: number[],
  maxMembers: number,
): Promise<{ full: true } | { full: false; added: number[] }> {
  return app.prisma.transaction(async (tx) => {
    await tx.orm.public.Conversation.where({ id: conversationId }).forNoKeyUpdate().first()

    const members = await tx.orm.public.ConversationMember
      .where({ conversationId })
      .select('userId')
      .all()
    const current = new Set(members.map((member) => member.userId))
    const added = newMemberIds(current, userIds)

    if (current.size + added.length > maxMembers) return { full: true }

    for (const userId of added) {
      await tx.orm.public.ConversationMember.create({
        memberKey: createMemberKey(conversationId, userId),
        conversationId,
        userId,
        role: 'MEMBER',
      })
    }

    return { full: false, added }
  })
}

// A group whose owner was deleted with their account has no owner left (the row
// went with ON DELETE CASCADE). Called before owner-only actions: the member who
// joined first becomes owner.
export async function ensureGroupOwner(app: FastifyInstance, conversationId: number) {
  await app.prisma.transaction(async (tx) => {
    await tx.orm.public.Conversation.where({ id: conversationId }).forNoKeyUpdate().first()

    const members = await tx.orm.public.ConversationMember
      .where({ conversationId })
      .select('id', 'role', 'joinedAt')
      .all()

    if (members.some((member) => member.role === 'OWNER')) return

    const nextOwner = pickNextOwner(members)
    if (nextOwner) {
      await tx.orm.public.ConversationMember
        .where({ id: nextOwner.id })
        .update({ role: 'OWNER' })
    }
  })
}

// Promotes a group member to ADMIN, or demotes them back to MEMBER
export async function updateMemberRole(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
  role: 'ADMIN' | 'MEMBER',
) {
  return app.prisma.orm.public.ConversationMember
    .where({
      memberKey: createMemberKey(conversationId, userId),
    })
    .update({ role })
}

// Removes a member from a group.
export async function removeMember(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
) {
  return app.prisma.orm.public.ConversationMember
    .where({
      memberKey: createMemberKey(conversationId, userId),
    })
    .delete()
}


// Removes the user from the group. The member who joined first becomes owner if
// the owner leaves; the group is deleted when nobody is left.
export async function leaveConversation(
  app: FastifyInstance,
  conversationId: number,
  userId: number,
): Promise<{ deleted: boolean; left: boolean }> {
  return app.prisma.transaction(async (tx) => {
    // Locks the conversation so that two members leaving at once see each other
    await tx.orm.public.Conversation.where({ id: conversationId }).forNoKeyUpdate().first()

    const leaving = await tx.orm.public.ConversationMember
      .where({ memberKey: createMemberKey(conversationId, userId) })
      .select('id', 'role')
      .delete()

    const remaining = await tx.orm.public.ConversationMember
      .where({ conversationId })
      .select('id', 'role', 'joinedAt')
      .all()

    if (remaining.length === 0) {
      await tx.orm.public.Conversation.where({ id: conversationId }).delete()
      return { deleted: true, left: Boolean(leaving) }
    }

    const hasOwner = remaining.some((member) => member.role === 'OWNER')
    if (leaving?.role === 'OWNER' || !hasOwner) {
      const nextOwner = pickNextOwner(remaining)
      if (nextOwner) {
        await tx.orm.public.ConversationMember
          .where({ id: nextOwner.id })
          .update({ role: 'OWNER' })
      }
    }

    return { deleted: false, left: Boolean(leaving) }
  })
}

export async function deleteConversation(
  app: FastifyInstance,
  conversationId: number,
) {
  return app.prisma.transaction(async (tx) => {
    await tx.orm.public.Conversation
      .where({ id: conversationId })
      .delete()
  })
}
