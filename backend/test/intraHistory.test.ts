import { describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import {
  parseCorrectionPoints,
  parseLogtime,
  syncIntraHistory,
  toSeconds,
} from '../src/service/intraHistory.ts'

describe('toSeconds', () => {
  it('converts the 42 duration to seconds', () => {
    expect(toSeconds('05:23:12.097917')).toBe(19392)
    expect(toSeconds('00:00:00')).toBe(0)
  })
})

describe('parseLogtime', () => {
  it('turns each day into seconds', () => {
    expect(
      parseLogtime({
        '2026-12-01': '00:30:00',
        '2026-12-02': '01:00:00.5',
        '2026-12-03': 'oops',
      }),
    ).toEqual([
      { day: '2026-12-01', seconds: 1800 },
      { day: '2026-12-02', seconds: 3600 },
    ])
  })
})

describe('parseCorrectionPoints', () => {
  it('keeps the fields we need', () => {
    const rows = parseCorrectionPoints([
      {
        id: 7,
        sum: -1,
        total: 4,
        reason: 'Defense plannification',
        created_at: '2026-12-01T10:00:00.000Z',
      },
      { id: 8, sum: 1, total: 5, reason: null, created_at: '2026-12-02T10:00:00.000Z' },
    ])

    expect(
      rows.map(({ historicId, sum, total, reason }) => ({ historicId, sum, total, reason })),
    ).toEqual([
      { historicId: 7, sum: -1, total: 4, reason: 'Defense plannification' },
      { historicId: 8, sum: 1, total: 5, reason: '' },
    ])
    expect(rows[0]?.createdAt.toString()).toBe('2026-12-01T10:00:00Z')
  })
})

// Just enough of app.prisma for the sync: reads return the given last rows, writes are recorded
function fakeApp(last: { day?: string; createdAt?: string } = {}) {
  const upserts: Record<string, unknown[]> = { IntraLogtime: [], IntraCorrectionPoint: [] }
  const model = (name: string, row: unknown) => ({
    where: () => ({ select: () => ({ orderBy: () => ({ first: async () => row }) }) }),
    upsert: async (input: unknown) => {
      upserts[name]?.push(input)
    },
  })
  const orm = {
    public: {
      IntraLogtime: model('IntraLogtime', last.day ? { day: last.day } : null),
      IntraCorrectionPoint: model(
        'IntraCorrectionPoint',
        last.createdAt ? { createdAt: Temporal.Instant.from(last.createdAt) } : null,
      ),
    },
  }
  const log = { info: vi.fn(), warn: vi.fn() }
  const app = {
    log,
    prisma: {
      orm,
      transaction: async (run: (tx: { orm: typeof orm }) => Promise<void>) => run({ orm }),
    },
  } as unknown as FastifyInstance

  return { app, upserts, log }
}

const correctionPage = (count: number, firstId: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: firstId + index,
    sum: 1,
    total: index,
    reason: 'Earning after defense',
    created_at: '2026-12-01T10:00:00.000Z',
  }))

describe('syncIntraHistory', () => {
  it('takes the default ranges on the first sync and stops on a short page', async () => {
    const { app, upserts } = fakeApp()
    const paths: string[] = []
    const fetchJson = vi.fn(async (path: string) => {
      paths.push(path)
      if (path.includes('locations_stats')) return { '2026-12-01': '02:00:00' }
      return path.includes('page%5Bnumber%5D=1') ? correctionPage(100, 1) : correctionPage(3, 101)
    })
    const wait = vi.fn(async () => {})

    await syncIntraHistory(app, 1, 4242, 'token', { fetchJson, wait })

    expect(paths).toHaveLength(3)
    expect(paths[0]).toBe('/users/4242/locations_stats?time_zone=Europe%2FParis')
    expect(paths[1]).not.toContain('range')
    expect(wait).toHaveBeenCalledTimes(2)
    expect(upserts.IntraLogtime).toEqual([
      {
        create: { userId: 1, day: '2026-12-01', seconds: 7200 },
        update: { seconds: 7200 },
        conflictOn: { userId: 1, day: '2026-12-01' },
      },
    ])
    expect(upserts.IntraCorrectionPoint).toHaveLength(103)
  })

  it('only asks for what is new and never makes more than 6 calls', async () => {
    const { app } = fakeApp({ day: '2026-11-30', createdAt: '2026-11-29T08:00:00Z' })
    const paths: string[] = []
    const fetchJson = vi.fn(async (path: string) => {
      paths.push(path)
      return path.includes('locations_stats') ? {} : correctionPage(100, paths.length * 100)
    })

    await syncIntraHistory(app, 1, 4242, 'token', { fetchJson, wait: async () => {} })

    expect(paths).toHaveLength(6)
    expect(paths[0]).toContain('begin_at=2026-11-30')
    expect(decodeURIComponent(paths[1] ?? '')).toContain('range[created_at]=2026-11-29T08:00:00Z,')
  })

  it('logs a 42 failure instead of throwing', async () => {
    const { app, log } = fakeApp()
    const fetchJson = vi.fn(async () => {
      throw new Error('42 api 403')
    })

    await expect(
      syncIntraHistory(app, 1, 4242, 'token', { fetchJson, wait: async () => {} }),
    ).resolves.toBeUndefined()
    expect(log.warn).toHaveBeenCalledTimes(1)
  })
})
