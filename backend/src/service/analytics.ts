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

// heartbeat every 60s, but with 2 tabs open we would get 2 per minute
export function isNewMinute(lastSeenAt: Temporal.Instant | null, now: Temporal.Instant) {
  return !lastSeenAt || now.epochMilliseconds - lastSeenAt.epochMilliseconds >= 50_000
}

// called on the presence heartbeat, before lastSeenAt is updated
export async function recordOnlineMinute(app: FastifyInstance, userId: number) {
  const user = await app.prisma.orm.public.User
    .where({ id: userId })
    .select('lastSeenAt')
    .first()

  if (user && isNewMinute(user.lastSeenAt, Temporal.Now.instant()))
    await recordActivity(app, userId, 'minutesOnline')
}
