import { describe, expect, it } from 'vitest'
import { MAX_CHALLENGE_ATTEMPTS, MAX_EMAIL_CODES, claimEmailCode, takeAttempt } from '../src/service/twoFactor.ts'

type Row = { id: number; attempts: number; emailCodesSent: number; emailCodeSentAt: Date | null; emailCodeHash: string | null; expiresAt: Date; usedAt: Date | null }

// A one-row TwoFactorChallenge table. Each read and write waits a turn, so that requests
// started together all read before any of them writes, like parallel HTTP requests.
function fakeApp(row: Row) {
  const query = (filters: Partial<Row>[] = []) => ({
    where(filter: Partial<Row> | ((c: unknown) => unknown)) {
      return query(typeof filter === 'function' ? filters : [...filters, filter])
    },
    async first() {
      await new Promise((resolve) => setTimeout(resolve, 0))
      return matches(filters) ? { ...row } : null
    },
    async updateAndCount(changes: Partial<Row>) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (!matches(filters))
        return 0
      Object.assign(row, changes)
      return 1
    },
  })
  const matches = (filters: Partial<Row>[]) => filters.every((filter) =>
    Object.entries(filter).every(([key, value]) => row[key as keyof Row] === value))
  return { prisma: { orm: { public: { TwoFactorChallenge: query() } } } } as never
}

const newRow = (): Row => ({ id: 1, attempts: 0, emailCodesSent: 0, emailCodeSentAt: null, emailCodeHash: null, expiresAt: new Date(Date.now() + 600_000), usedAt: null })

describe('takeAttempt', () => {
  it(`gives at most ${MAX_CHALLENGE_ATTEMPTS} attempts to 30 parallel requests`, async () => {
    const row = newRow()
    const app = fakeApp(row)
    const results = await Promise.all(Array.from({ length: 30 }, () => takeAttempt(app, 1)))

    expect(results.filter((left) => left !== null)).toHaveLength(MAX_CHALLENGE_ATTEMPTS)
    expect(results.filter((left) => left !== null).sort()).toEqual([0, 1, 2, 3, 4])
    expect(row.attempts).toBe(MAX_CHALLENGE_ATTEMPTS)
  })

  it('counts down one attempt at a time', async () => {
    const app = fakeApp(newRow())
    expect(await takeAttempt(app, 1)).toBe(4)
    expect(await takeAttempt(app, 1)).toBe(3)
  })
})

describe('claimEmailCode', () => {
  it('lets only one of several parallel calls send a code', async () => {
    const row = newRow()
    const app = fakeApp(row)
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => claimEmailCode(app, 1, `hash-${i}`, 30_000)))

    expect(results.filter((claim) => claim?.status === 'ok')).toHaveLength(1)
    expect(results.filter((claim) => claim?.status === 'cooldown')).toHaveLength(9)
    expect(row.emailCodesSent).toBe(1)
  })

  it(`says limit, not cooldown, after ${MAX_EMAIL_CODES} codes`, async () => {
    const row = { ...newRow(), emailCodesSent: MAX_EMAIL_CODES, emailCodeSentAt: new Date(0) }
    expect(await claimEmailCode(fakeApp(row), 1, 'hash', 30_000)).toEqual({ status: 'limit' })
  })

  it('sends again once the cooldown is over', async () => {
    const row = { ...newRow(), emailCodesSent: 1, emailCodeSentAt: new Date(Date.now() - 31_000) }
    const claim = await claimEmailCode(fakeApp(row), 1, 'new-hash', 30_000)
    expect(claim).toEqual({ status: 'ok', expiresAt: row.expiresAt })
    expect(row).toMatchObject({ emailCodesSent: 2, emailCodeHash: 'new-hash' })
  })
})
