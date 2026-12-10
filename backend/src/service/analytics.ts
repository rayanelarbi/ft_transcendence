import type { FastifyInstance } from 'fastify'
import { Temporal } from 'temporal-polyfill'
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
    await app.prisma.transaction(async (tx) => {
      // upsert locks the row, so 2 requests at the same time don't lose a +1
      const row = await tx.orm.public.UserDailyActivity.upsert({
        create: { userId, day },
        update: {},
        conflictOn: { userId, day },
      })

      await tx.orm.public.UserDailyActivity
        .where({ id: row.id })
        .update({ [counter]: Math.max(0, row[counter] + delta) })
    })
    notifyAnalyticsChanged(app, userId)
  }
  catch (err) {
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
