import type { FastifyInstance } from 'fastify'

// Live updates of schedules, on the planner socket: one room per schedule

export function notifyScheduleUpdated(app: FastifyInstance, scheduleId: number, by: number) {
  app.scheduleHub.send(scheduleId, { type: 'schedule:updated', scheduleId, by })
}

export function notifyScheduleRemoved(app: FastifyInstance, scheduleId: number) {
  app.scheduleHub.send(scheduleId, { type: 'schedule:removed', scheduleId })
  app.scheduleHub.closeRoom(scheduleId)
}
