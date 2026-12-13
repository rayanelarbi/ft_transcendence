import { describe, expect, it } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import {
  canAddEvents,
  canChangeEvent,
  canSee,
  createScheduleMemberKey,
  parseInstant,
  scheduleAccess,
  seesEventDetails,
  validEventTimes,
  validRange,
  viewEvent,
  type ScheduleAccess,
} from '../src/service/schedule.ts'

const OWNER = 1
const EDITOR = 2
const MEMBER = 3
const FRIEND = 4
const STRANGER = 5

const at = (iso: string) => Temporal.Instant.from(iso)

// Access of each kind of user, as the routes compute it
function accessFor(userId: number, visibility: 'PRIVATE' | 'PUBLIC'): ScheduleAccess {
  const memberships: Record<number, { canEdit: boolean }> = {
    [EDITOR]: { canEdit: true },
    [MEMBER]: { canEdit: false },
  }
  return scheduleAccess(
    { ownerId: OWNER, visibility },
    userId,
    memberships[userId] ?? null,
    userId === FRIEND,
  )
}

describe('scheduleAccess', () => {
  it.each([
    ['PRIVATE', OWNER, 'owner'],
    ['PRIVATE', EDITOR, 'editor'],
    ['PRIVATE', MEMBER, 'member'],
    ['PRIVATE', FRIEND, 'none'],
    ['PRIVATE', STRANGER, 'none'],
    ['PUBLIC', OWNER, 'owner'],
    ['PUBLIC', EDITOR, 'editor'],
    ['PUBLIC', MEMBER, 'member'],
    ['PUBLIC', FRIEND, 'friend'],
    ['PUBLIC', STRANGER, 'none'],
  ] as const)('a %s schedule gives user %i the %s access', (visibility, userId, expected) => {
    expect(accessFor(userId, visibility)).toBe(expected)
  })

  it('lets everyone but strangers see, and only the owner and editors add events', () => {
    expect(canSee('friend')).toBe(true)
    expect(canSee('none')).toBe(false)
    expect(canAddEvents('owner')).toBe(true)
    expect(canAddEvents('editor')).toBe(true)
    expect(canAddEvents('member')).toBe(false)
    expect(canAddEvents('friend')).toBe(false)
  })
})

describe('event visibility', () => {
  const publicEvent = { visibility: 'PUBLIC', creatorId: EDITOR }
  const privateEvent = { visibility: 'PRIVATE', creatorId: EDITOR }

  it('shows a public event to everyone who sees the schedule', () => {
    for (const userId of [OWNER, EDITOR, MEMBER, FRIEND]) {
      expect(seesEventDetails(publicEvent, accessFor(userId, 'PUBLIC'), userId)).toBe(true)
    }
  })

  it('shows a private event only to its creator and the owner', () => {
    expect(seesEventDetails(privateEvent, 'owner', OWNER)).toBe(true)
    expect(seesEventDetails(privateEvent, 'editor', EDITOR)).toBe(true)
    expect(seesEventDetails(privateEvent, 'member', MEMBER)).toBe(false)
    expect(seesEventDetails(privateEvent, 'friend', FRIEND)).toBe(false)
  })

  it('lets the owner change any event, an editor only those they can read', () => {
    const othersPrivate = { visibility: 'PRIVATE', creatorId: OWNER }
    expect(canChangeEvent(othersPrivate, 'owner', OWNER)).toBe(true)
    expect(canChangeEvent(othersPrivate, 'editor', EDITOR)).toBe(false)
    expect(canChangeEvent(privateEvent, 'editor', EDITOR)).toBe(true)
    expect(canChangeEvent(publicEvent, 'editor', 99)).toBe(true)
    expect(canChangeEvent(publicEvent, 'member', MEMBER)).toBe(false)
    expect(canChangeEvent(publicEvent, 'friend', FRIEND)).toBe(false)
  })
})

describe('viewEvent', () => {
  const event = {
    id: 9,
    scheduleId: 4,
    creatorId: EDITOR,
    title: 'Dentist',
    description: 'Bring the card',
    startsAt: at('2026-12-07T09:00:00Z'),
    endsAt: at('2026-12-07T10:00:00Z'),
    allDay: false,
    visibility: 'PRIVATE' as const,
  }

  it('gives only the slot of a private event of someone else', () => {
    expect(viewEvent(event, 'member', MEMBER)).toEqual({
      id: 9,
      scheduleId: 4,
      startsAt: '2026-12-07T09:00:00Z',
      endsAt: '2026-12-07T10:00:00Z',
      allDay: false,
      busy: true,
    })
  })

  it('gives the details to its creator, with what they may do', () => {
    expect(viewEvent(event, 'editor', EDITOR)).toMatchObject({
      busy: false,
      title: 'Dentist',
      description: 'Bring the card',
      visibility: 'PRIVATE',
      canChange: true,
    })
  })
})

describe('validEventTimes', () => {
  it('needs an end after the start', () => {
    expect(validEventTimes(at('2026-12-07T09:00:00Z'), at('2026-12-07T10:00:00Z'))).toBe(true)
    expect(validEventTimes(at('2026-12-07T09:00:00Z'), at('2026-12-07T09:00:00Z'))).toBe(false)
    expect(validEventTimes(at('2026-12-07T10:00:00Z'), at('2026-12-07T09:00:00Z'))).toBe(false)
  })

  it('refuses an event longer than 31 days', () => {
    expect(validEventTimes(at('2026-12-01T00:00:00Z'), at('2027-01-01T00:00:00Z'))).toBe(true)
    expect(validEventTimes(at('2026-12-01T00:00:00Z'), at('2027-01-02T00:00:00Z'))).toBe(false)
  })
})

describe('validRange', () => {
  it('reads at most 62 days at once', () => {
    expect(validRange(at('2026-12-01T00:00:00Z'), at('2027-01-31T00:00:00Z'))).toBe(true)
    expect(validRange(at('2026-12-01T00:00:00Z'), at('2027-02-02T00:00:00Z'))).toBe(false)
    expect(validRange(at('2026-12-02T00:00:00Z'), at('2026-12-01T00:00:00Z'))).toBe(false)
  })
})

describe('parseInstant', () => {
  it('reads an ISO instant and nothing else', () => {
    expect(parseInstant('2026-12-07T09:00:00+01:00')?.toString()).toBe('2026-12-07T08:00:00Z')
    expect(parseInstant('2026-12-07')).toBeNull()
    expect(parseInstant(42)).toBeNull()
  })
})

describe('createScheduleMemberKey', () => {
  it('joins the schedule and the user', () => {
    expect(createScheduleMemberKey(4, 12)).toBe('4:12')
  })
})
