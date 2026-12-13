import type { FastifyInstance } from 'fastify'
import { and, or } from '@prisma/orm-postgres/orm-client'
import { Temporal } from 'temporal-polyfill'
import type { Models } from '../../prisma/contract.d'
import { isBlockedEitherWay } from './blocks.ts'
import { createPairKey } from './friends.ts'
import { notifyScheduleRemoved, notifyScheduleUpdated } from './scheduleNotify.ts'

// Shared schedules: who may see and change what, and the queries.
//
// A PRIVATE schedule is seen by its owner and members. A PUBLIC one is also
// seen, read only, by the owner's friends. Members with canEdit add, change and
// delete events; the owner also renames the schedule, changes its visibility,
// and manages members. A PRIVATE event shows its details only to its creator
// and the owner: the others see a busy slot.

type Tx = Parameters<Parameters<FastifyInstance['prisma']['transaction']>[0]>[0]
// The columns only, without the relations
type Schedule = Pick<
  Models.public_Schedule,
  'id' | 'ownerId' | 'title' | 'visibility' | 'createdAt' | 'updatedAt'
>
type ScheduleEvent = Pick<
  Models.public_ScheduleEvent,
  | 'id'
  | 'scheduleId'
  | 'creatorId'
  | 'title'
  | 'description'
  | 'startsAt'
  | 'endsAt'
  | 'allDay'
  | 'visibility'
>

export type Visibility = 'PRIVATE' | 'PUBLIC'
export type ScheduleAccess = 'owner' | 'editor' | 'member' | 'friend' | 'none'

export const SCHEDULE_TITLE_MAX = 60
export const EVENT_TITLE_MAX = 100
export const EVENT_DESCRIPTION_MAX = 1000
// The longest period one request may read, and the longest event
export const RANGE_MAX_DAYS = 62
export const EVENT_MAX_DAYS = 31

//////// Access rules (pure) ////////

export function scheduleAccess(
  schedule: { ownerId: number; visibility: string },
  userId: number,
  membership: { canEdit: boolean } | null,
  isOwnersFriend: boolean,
): ScheduleAccess {
  if (schedule.ownerId === userId) return 'owner'
  if (membership) return membership.canEdit ? 'editor' : 'member'
  if (schedule.visibility === 'PUBLIC' && isOwnersFriend) return 'friend'
  return 'none'
}

export const canSee = (access: ScheduleAccess) => access !== 'none'
export const canAddEvents = (access: ScheduleAccess) => access === 'owner' || access === 'editor'
export const isMember = (access: ScheduleAccess) =>
  access === 'owner' || access === 'editor' || access === 'member'

// Who sees the details of an event (title, description), not only its slot
export function seesEventDetails(
  event: { visibility: string; creatorId: number | null },
  access: ScheduleAccess,
  userId: number,
) {
  return event.visibility === 'PUBLIC' || access === 'owner' || event.creatorId === userId
}

// An editor changes the events they can read; the owner changes all of them
export function canChangeEvent(
  event: { visibility: string; creatorId: number | null },
  access: ScheduleAccess,
  userId: number,
) {
  if (access === 'owner') return true
  return access === 'editor' && seesEventDetails(event, access, userId)
}

export type EventView =
  | {
      id: number
      scheduleId: number
      startsAt: string
      endsAt: string
      allDay: boolean
      busy: false
      title: string
      description: string | null
      visibility: Visibility
      creatorId: number | null
      canChange: boolean
    }
  // A private event of someone else: only its slot
  | {
      id: number
      scheduleId: number
      startsAt: string
      endsAt: string
      allDay: boolean
      busy: true
    }

export function viewEvent(event: ScheduleEvent, access: ScheduleAccess, userId: number): EventView {
  const slot = {
    id: event.id,
    scheduleId: event.scheduleId,
    startsAt: event.startsAt.toString(),
    endsAt: event.endsAt.toString(),
    allDay: event.allDay,
  }
  if (!seesEventDetails(event, access, userId)) return { ...slot, busy: true }

  return {
    ...slot,
    busy: false,
    title: event.title,
    description: event.description,
    visibility: event.visibility as Visibility,
    creatorId: event.creatorId,
    canChange: canChangeEvent(event, access, userId),
  }
}

export function createScheduleMemberKey(scheduleId: number, userId: number) {
  return `${scheduleId}:${userId}`
}

// An ISO instant sent by a client; null when it is not one
export function parseInstant(value: unknown): Temporal.Instant | null {
  if (typeof value !== 'string') return null
  try {
    return Temporal.Instant.from(value)
  } catch {
    return null
  }
}

// An event ends after it starts, and lasts at most EVENT_MAX_DAYS
export function validEventTimes(startsAt: Temporal.Instant, endsAt: Temporal.Instant) {
  const length = endsAt.epochMilliseconds - startsAt.epochMilliseconds
  return length > 0 && length <= EVENT_MAX_DAYS * 24 * 60 * 60 * 1000
}

// A period to read: from before to, at most RANGE_MAX_DAYS long
export function validRange(from: Temporal.Instant, to: Temporal.Instant) {
  const length = to.epochMilliseconds - from.epochMilliseconds
  return length > 0 && length <= RANGE_MAX_DAYS * 24 * 60 * 60 * 1000
}

//////// Reads ////////

async function areFriends(app: FastifyInstance, firstUserId: number, secondUserId: number) {
  const friendship = await app.prisma.orm.public.Friendship.select('status')
    .where({ pairKey: createPairKey(firstUserId, secondUserId) })
    .first()
  return friendship?.status === 'ACCEPTED'
}

async function accessOf(app: FastifyInstance, schedule: Schedule, userId: number) {
  if (schedule.ownerId === userId) return 'owner' as const

  const membership = await app.prisma.orm.public.ScheduleMember.select('canEdit')
    .where({ memberKey: createScheduleMemberKey(schedule.id, userId) })
    .first()
  const friend =
    !membership &&
    schedule.visibility === 'PUBLIC' &&
    (await areFriends(app, schedule.ownerId, userId))
  return scheduleAccess(schedule, userId, membership, friend)
}

// The schedule and what the user may do with it; null when they cannot see it
export async function findScheduleAccess(app: FastifyInstance, scheduleId: number, userId: number) {
  const schedule = await app.prisma.orm.public.Schedule.where({ id: scheduleId }).first()
  if (!schedule) return null

  const access = await accessOf(app, schedule, userId)
  return canSee(access) ? { schedule, access } : null
}

const OWNER_FIELDS = ['id', 'username', 'avatar'] as const

export type ScheduleSummary = {
  id: number
  title: string
  visibility: Visibility
  owner: { id: number; username: string; avatar: string }
  access: Exclude<ScheduleAccess, 'none'>
  updatedAt: string
}

// The schedules the user owns, is a member of, and the public ones of their friends
export async function listSchedules(
  app: FastifyInstance,
  userId: number,
): Promise<ScheduleSummary[]> {
  const orm = app.prisma.orm.public
  const [memberships, friendships] = await Promise.all([
    orm.ScheduleMember.select('scheduleId', 'canEdit').where({ userId }).all(),
    orm.Friendship.select('requesterId', 'addresseeId')
      .where((friendship) =>
        and(
          friendship.status.eq('ACCEPTED'),
          or(friendship.requesterId.eq(userId), friendship.addresseeId.eq(userId)),
        ),
      )
      .all(),
  ])

  const canEditOf = new Map(memberships.map((member) => [member.scheduleId, member.canEdit]))
  const friendIds = friendships.map((friendship) =>
    friendship.requesterId === userId ? friendship.addresseeId : friendship.requesterId,
  )

  const schedules = await orm.Schedule.where((schedule) =>
    or(
      schedule.ownerId.eq(userId),
      schedule.id.in([0, ...canEditOf.keys()]),
      and(schedule.visibility.eq('PUBLIC'), schedule.ownerId.in([0, ...friendIds])),
    ),
  )
    .include('owner', (users) => users.select(...OWNER_FIELDS))
    .orderBy((schedule) => schedule.updatedAt.desc())
    .all()

  const friends = new Set(friendIds)
  return schedules.flatMap((schedule) => {
    const canEdit = canEditOf.get(schedule.id)
    const membership = canEdit === undefined ? null : { canEdit }
    const access = scheduleAccess(schedule, userId, membership, friends.has(schedule.ownerId))
    if (access === 'none' || !schedule.owner) return []
    return [
      {
        id: schedule.id,
        title: schedule.title,
        visibility: schedule.visibility as Visibility,
        owner: {
          id: schedule.owner.id,
          username: schedule.owner.username,
          avatar: schedule.owner.avatar,
        },
        access,
        updatedAt: schedule.updatedAt.toString(),
      },
    ]
  })
}

export type ScheduleMemberView = {
  userId: number
  username: string
  avatar: string
  canEdit: boolean
}

// A schedule with its events in [from, to); members only for members
export async function getScheduleDetail(
  app: FastifyInstance,
  scheduleId: number,
  userId: number,
  from: Temporal.Instant,
  to: Temporal.Instant,
) {
  const found = await findScheduleAccess(app, scheduleId, userId)
  if (!found) return null
  const { schedule, access } = found
  const orm = app.prisma.orm.public

  const [owner, members, events] = await Promise.all([
    orm.User.select(...OWNER_FIELDS)
      .where({ id: schedule.ownerId })
      .first(),
    isMember(access)
      ? orm.ScheduleMember.select('userId', 'canEdit')
          .where({ scheduleId })
          .include('user', (users) => users.select('username', 'avatar'))
          .orderBy((member) => member.joinedAt.asc())
          .all()
      : Promise.resolve([]),
    orm.ScheduleEvent.where({ scheduleId })
      .where((event) => and(event.startsAt.lt(to), event.endsAt.gt(from)))
      .orderBy((event) => event.startsAt.asc())
      .all(),
  ])

  return {
    id: schedule.id,
    title: schedule.title,
    visibility: schedule.visibility as Visibility,
    owner: owner ?? { id: schedule.ownerId, username: '', avatar: '' },
    access,
    updatedAt: schedule.updatedAt.toString(),
    members: members.flatMap((member): ScheduleMemberView[] =>
      member.user
        ? [
            {
              userId: member.userId,
              username: member.user.username,
              avatar: member.user.avatar,
              canEdit: member.canEdit,
            },
          ]
        : [],
    ),
    events: events.map((event) => viewEvent(event, access, userId)),
  }
}

//////// Writes ////////

export type ScheduleRefusal = 'not_found' | 'forbidden' | 'invalid' | 'user_not_found' | 'blocked'

export type ScheduleResult<T> = { ok: true; value: T } | { ok: false; reason: ScheduleRefusal }

class ScheduleRefused extends Error {
  readonly reason: ScheduleRefusal

  constructor(reason: ScheduleRefusal) {
    super(reason)
    this.reason = reason
  }
}

/**
 * Runs `run` in a transaction holding the schedule row lock (the schedule's
 * mutex: changes to one schedule wait for each other), after moving its
 * updatedAt to now. `allowed` decides with the user's access; a schedule the
 * user cannot see is not found. Tells the schedule's viewers once committed.
 */
async function mutateSchedule<T>(
  app: FastifyInstance,
  scheduleId: number,
  userId: number,
  allowed: (access: ScheduleAccess) => boolean,
  run: (tx: Tx, schedule: Schedule, access: ScheduleAccess, now: Temporal.Instant) => Promise<T>,
  notify = true,
): Promise<ScheduleResult<T>> {
  let value: T
  try {
    value = await app.prisma.transaction(async (tx) => {
      const schedule = await tx.orm.public.Schedule.where({ id: scheduleId })
        .forNoKeyUpdate()
        .first()
      if (!schedule) throw new ScheduleRefused('not_found')

      const access = await accessOf(app, schedule, userId)
      if (!canSee(access)) throw new ScheduleRefused('not_found')
      if (!allowed(access)) throw new ScheduleRefused('forbidden')

      const now = Temporal.Now.instant()
      const touched = await tx.orm.public.Schedule.where({ id: scheduleId }).update({
        updatedAt: now,
      })
      if (!touched) throw new ScheduleRefused('not_found')
      return run(tx, touched, access, now)
    })
  } catch (error: unknown) {
    if (error instanceof ScheduleRefused) return { ok: false, reason: error.reason }
    throw error
  }

  if (notify) notifyScheduleUpdated(app, scheduleId, userId)
  return { ok: true, value }
}

const isOwner = (access: ScheduleAccess) => access === 'owner'

export async function createSchedule(
  app: FastifyInstance,
  userId: number,
  title: string,
  visibility: Visibility,
) {
  return app.prisma.orm.public.Schedule.create({ ownerId: userId, title, visibility })
}

export function updateSchedule(
  app: FastifyInstance,
  userId: number,
  scheduleId: number,
  changes: { title?: string; visibility?: Visibility },
) {
  return mutateSchedule(app, scheduleId, userId, isOwner, async (tx, schedule) => {
    const updated = await tx.orm.public.Schedule.where({ id: schedule.id }).update(changes)
    if (!updated) throw new ScheduleRefused('not_found')
    return updated
  })
}

export async function deleteSchedule(app: FastifyInstance, userId: number, scheduleId: number) {
  const result = await mutateSchedule(
    app,
    scheduleId,
    userId,
    isOwner,
    async (tx, schedule) => {
      await tx.orm.public.Schedule.where({ id: schedule.id }).delete()
      return { id: schedule.id }
    },
    false,
  )
  if (result.ok) notifyScheduleRemoved(app, scheduleId)
  return result
}

// Adds a member by username, or changes their right to edit
export function setMember(
  app: FastifyInstance,
  userId: number,
  scheduleId: number,
  username: string,
  canEdit: boolean,
) {
  return mutateSchedule(app, scheduleId, userId, isOwner, async (tx, schedule) => {
    const user = await tx.orm.public.User.select('id', 'username', 'avatar')
      .where({ username })
      .first()
    if (!user) throw new ScheduleRefused('user_not_found')
    if (user.id === schedule.ownerId) throw new ScheduleRefused('invalid')
    if (await isBlockedEitherWay(app, schedule.ownerId, user.id))
      throw new ScheduleRefused('blocked')

    const memberKey = createScheduleMemberKey(schedule.id, user.id)
    const existing = await tx.orm.public.ScheduleMember.where({ memberKey }).first()
    if (existing) await tx.orm.public.ScheduleMember.where({ memberKey }).update({ canEdit })
    else
      await tx.orm.public.ScheduleMember.create({
        memberKey,
        scheduleId: schedule.id,
        userId: user.id,
        canEdit,
      })

    return {
      member: { userId: user.id, username: user.username, avatar: user.avatar, canEdit },
      wasAdded: !existing,
    }
  })
}

// The owner removes a member; a member removes themself (leaves)
export function removeMember(
  app: FastifyInstance,
  userId: number,
  scheduleId: number,
  memberId: number,
) {
  const allowed = (access: ScheduleAccess) =>
    access === 'owner' || (memberId === userId && isMember(access))
  return mutateSchedule(app, scheduleId, userId, allowed, async (tx, schedule) => {
    const removed = await tx.orm.public.ScheduleMember.where({
      memberKey: createScheduleMemberKey(schedule.id, memberId),
    }).delete()
    if (!removed) throw new ScheduleRefused('not_found')
    return { userId: memberId }
  })
}

export type EventInput = {
  title: string
  description: string | null
  startsAt: Temporal.Instant
  endsAt: Temporal.Instant
  allDay: boolean
  visibility: Visibility
}

export function createEvent(
  app: FastifyInstance,
  userId: number,
  scheduleId: number,
  input: EventInput,
) {
  if (!validEventTimes(input.startsAt, input.endsAt))
    return Promise.resolve({ ok: false as const, reason: 'invalid' as const })

  return mutateSchedule(
    app,
    scheduleId,
    userId,
    canAddEvents,
    async (tx, schedule, access, now) => {
      const event = await tx.orm.public.ScheduleEvent.create({
        ...input,
        scheduleId: schedule.id,
        creatorId: userId,
        createdAt: now,
        updatedAt: now,
      })
      return viewEvent(event, access, userId)
    },
  )
}

// Same as mutateSchedule, for the schedule of one event the user may change
async function mutateEvent<T>(
  app: FastifyInstance,
  userId: number,
  eventId: number,
  run: (tx: Tx, event: ScheduleEvent, access: ScheduleAccess, now: Temporal.Instant) => Promise<T>,
): Promise<ScheduleResult<T>> {
  const found = await app.prisma.orm.public.ScheduleEvent.select('scheduleId')
    .where({ id: eventId })
    .first()
  if (!found) return { ok: false, reason: 'not_found' }

  return mutateSchedule(
    app,
    found.scheduleId,
    userId,
    canAddEvents,
    async (tx, schedule, access, now) => {
      const event = await tx.orm.public.ScheduleEvent.where({
        id: eventId,
        scheduleId: schedule.id,
      }).first()
      if (!event) throw new ScheduleRefused('not_found')
      if (!canChangeEvent(event, access, userId)) throw new ScheduleRefused('forbidden')
      return run(tx, event, access, now)
    },
  )
}

export function updateEvent(
  app: FastifyInstance,
  userId: number,
  eventId: number,
  changes: Partial<EventInput>,
) {
  return mutateEvent(app, userId, eventId, async (tx, event, access, now) => {
    if (!validEventTimes(changes.startsAt ?? event.startsAt, changes.endsAt ?? event.endsAt))
      throw new ScheduleRefused('invalid')

    const updated = await tx.orm.public.ScheduleEvent.where({ id: event.id }).update({
      ...changes,
      updatedAt: now,
    })
    if (!updated) throw new ScheduleRefused('not_found')
    return viewEvent(updated, access, userId)
  })
}

export function deleteEvent(app: FastifyInstance, userId: number, eventId: number) {
  return mutateEvent(app, userId, eventId, async (tx, event) => {
    await tx.orm.public.ScheduleEvent.where({ id: event.id }).delete()
    return { id: event.id }
  })
}
