import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Temporal } from 'temporal-polyfill'
import { isUserOnline, toPublicUserSummary } from '../src/service/presence.ts'

const NOW = Date.UTC(2026, 11, 1, 12, 0, 0)
const secondsAgo = (s: number) => Temporal.Instant.fromEpochMilliseconds(NOW - s * 1000)

describe('isUserOnline', () => {
  // Spy on Temporal.Now directly: on runtimes with a native Temporal (Node 26+)
  // fake timers do not move it
  beforeEach(() => {
    vi.spyOn(Temporal.Now, 'instant').mockReturnValue(Temporal.Instant.fromEpochMilliseconds(NOW))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is false for a user never seen', () => {
    expect(isUserOnline(null)).toBe(false)
  })

  it('is true for a user seen just now', () => {
    expect(isUserOnline(secondsAgo(0))).toBe(true)
  })

  it('is true at exactly two minutes', () => {
    expect(isUserOnline(secondsAgo(120))).toBe(true)
  })

  it('is false after two minutes', () => {
    expect(isUserOnline(secondsAgo(121))).toBe(false)
  })
})

describe('toPublicUserSummary', () => {
  // Spy on Temporal.Now directly: on runtimes with a native Temporal (Node 26+)
  // fake timers do not move it
  beforeEach(() => {
    vi.spyOn(Temporal.Now, 'instant').mockReturnValue(Temporal.Instant.fromEpochMilliseconds(NOW))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps the public fields and replaces lastSeenAt with isOnline', () => {
    const summary = toPublicUserSummary({
      id: 7,
      username: 'pear',
      login42: 'ppear',
      avatar: '/a.png',
      lastSeenAt: secondsAgo(10),
    })
    expect(summary).toEqual({
      id: 7,
      username: 'pear',
      login42: 'ppear',
      avatar: '/a.png',
      isOnline: true,
    })
    expect(summary).not.toHaveProperty('lastSeenAt')
  })

  it('marks a user never seen as offline', () => {
    const summary = toPublicUserSummary({
      id: 1,
      username: 'a',
      login42: null,
      avatar: '/a.png',
      lastSeenAt: null,
    })
    expect(summary.isOnline).toBe(false)
  })
})
