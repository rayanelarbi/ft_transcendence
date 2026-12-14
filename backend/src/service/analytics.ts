import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
import { param } from '@prisma/orm-postgres/relational-core/expression'
import { notifyAnalyticsChanged } from './analyticsHub.ts'

// we count days in Paris time, otherwise an evening session ends up on the next day
export const TIME_ZONE = 'Europe/Paris'

export function today(instant = Temporal.Now.instant()) {
  return instant.toZonedDateTimeISO(TIME_ZONE).toPlainDate().toString()
}

// +delta on one of today's counters
export async function recordActivity(
  app: FastifyInstance,
  userId: number,
  counter: 'minutesOnline' | 'logins' | 'tasksCompleted',
  delta = 1,
) {
  const day = today()

  try {
    // creates today's row if it is missing, changes nothing otherwise
    await app.prisma.orm.public.UserDailyActivity.upsert({
      create: { userId, day },
      update: {},
      conflictOn: { userId, day },
    })

    // the addition is done by Postgres in one UPDATE, which locks the row:
    // 2 requests at the same time wait for each other and no +1 is lost
    const plan = app.prisma.sql.public.UserDailyActivity.update((row, fns) => ({
      [counter]:
        fns.raw`GREATEST(${row[counter]} + ${param(delta, { codecId: 'pg/int4@1' })}, 0)`.returns(
          'pg/int4@1',
        ),
    }))
      .where((row, fns) => fns.and(fns.eq(row.userId, userId), fns.eq(row.day, day)))
      .build()
    await app.prisma.runtime().execute(plan)

    notifyAnalyticsChanged(app, userId)
  } catch (err) {
    // stats should never break the login or the planner
    app.log.warn({ err, userId }, 'recordActivity failed')
  }
}

// last minute counted for each user (epoch ms). Not lastSeenAt: every heartbeat
// moves it, even the ones we skip, so with 2 tabs 30 s apart nothing was counted
const lastCounted = new Map<number, number>()

// heartbeat every 60 s per tab: counts at most one minute every 50 s,
// whatever the number of tabs open
export function isNewMinute(counted: Map<number, number>, userId: number, now: number) {
  const last = counted.get(userId)
  if (last !== undefined && now - last < 50_000) return false
  counted.set(userId, now)
  return true
}

// called on the presence heartbeat
export async function recordOnlineMinute(app: FastifyInstance, userId: number) {
  if (isNewMinute(lastCounted, userId, Temporal.Now.instant().epochMilliseconds))
    await recordActivity(app, userId, 'minutesOnline')
}
