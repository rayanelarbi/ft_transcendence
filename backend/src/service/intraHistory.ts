import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import { TIME_ZONE } from './analytics.ts'
import { notifyAnalyticsChanged } from './analyticsHub.ts'

// /v2/me only has today's values, the history comes from 2 other routes:
// logtime per day + correction points history

const API = 'https://api.intra.42.fr/v2'
const PAGE_SIZE = 100
const MAX_PAGES = 5

// "05:23:12.097917" -> 19392
export function toSeconds(time: string) {
  const [hours, minutes, seconds] = time.split(':').map(Number)
  return hours * 3600 + minutes * 60 + Math.floor(seconds)
}

// locations_stats gives { "2026-11-30": "05:23:12.097917", ... }
export function parseLogtime(body: Record<string, string>) {
  return Object.entries(body)
    .map(([day, time]) => ({ day, seconds: toSeconds(time) }))
    .filter((row) => Number.isFinite(row.seconds))
}

type Historic = { id: number; sum: number; total: number; reason: string | null; created_at: string }

export function parseCorrectionPoints(body: Historic[]) {
  return body.map((row) => ({
    historicId: row.id,
    sum: row.sum,
    total: row.total,
    reason: row.reason ?? '',
    createdAt: Temporal.Instant.from(row.created_at),
  }))
}

type Options = {
  fetchJson?: (path: string) => Promise<unknown>
  wait?: () => Promise<void>
}

function get42(token: string) {
  return async (path: string) => {
    const res = await fetch(API + path, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok)
      throw new Error(`42 api ${res.status} on ${path.split('?')[0]}`)
    return res.json()
  }
}

// 42 allows 2 requests per second for the whole app
const halfSecond = () => new Promise<void>((resolve) => setTimeout(resolve, 500))

// Only gets what's new since last time: 1 call for the logtime, max 5 pages of points.
// Runs in the background after the 42 login, so it just logs if something goes wrong.
export async function syncIntraHistory(
  app: FastifyInstance,
  userId: number,
  intraId: number,
  token: string,
  { fetchJson = get42(token), wait = halfSecond }: Options = {},
) {
  let calls = 0
  const get = async (path: string) => {
    if (calls++ > 0)
      await wait()
    return fetchJson(path)
  }

  try {
    await syncLogtime(app, userId, intraId, get)
    await syncCorrectionPoints(app, userId, intraId, get)
    notifyAnalyticsChanged(app, userId)
  }
  catch (err) {
    app.log.warn({ err, userId }, '42 history sync failed')
  }
}

async function syncLogtime(app: FastifyInstance, userId: number, intraId: number, get: (path: string) => Promise<unknown>) {
  // last day we have, asked again because it was maybe not finished
  const last = await app.prisma.orm.public.IntraLogtime
    .where({ userId })
    .select('day')
    .orderBy((row) => row.day.desc())
    .first()

  const params = new URLSearchParams({ time_zone: TIME_ZONE })
  if (last)
    params.set('begin_at', last.day)

  const days = parseLogtime((await get(`/users/${intraId}/locations_stats?${params}`)) as Record<string, string>)

  await app.prisma.transaction(async (tx) => {
    for (const { day, seconds } of days) {
      await tx.orm.public.IntraLogtime.upsert({
        create: { userId, day, seconds },
        update: { seconds },
        conflictOn: { userId, day },
      })
    }
  })
}

async function syncCorrectionPoints(app: FastifyInstance, userId: number, intraId: number, get: (path: string) => Promise<unknown>) {
  const last = await app.prisma.orm.public.IntraCorrectionPoint
    .where({ userId })
    .select('createdAt')
    .orderBy((row) => row.createdAt.desc())
    .first()

  const points: ReturnType<typeof parseCorrectionPoints> = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({
      'page[size]': String(PAGE_SIZE),
      'page[number]': String(page),
      sort: '-created_at',
    })
    if (last)
      params.set('range[created_at]', `${last.createdAt},${Temporal.Now.instant()}`)

    const rows = (await get(`/users/${intraId}/correction_point_historics?${params}`)) as Historic[]
    points.push(...parseCorrectionPoints(rows))
    if (rows.length < PAGE_SIZE)
      break
  }

  await app.prisma.transaction(async (tx) => {
    for (const { historicId, sum, total, reason, createdAt } of points) {
      await tx.orm.public.IntraCorrectionPoint.upsert({
        create: { userId, historicId, sum, total, reason, createdAt },
        update: { sum, total, reason },
        conflictOn: { historicId },
      })
    }
  })
}
