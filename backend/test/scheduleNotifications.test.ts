import type { FastifyInstance } from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import {
  notifyScheduleMemberAdded,
  notifyScheduleMemberRemoved,
} from '../src/service/scheduleNotifications.ts'

function createTestApp() {
  const create = vi.fn(async (input: Record<string, unknown>) => input)
  const app = {
    prisma: {
      orm: {
        public: {
          Notification: { create },
        },
      },
    },
  } as unknown as FastifyInstance

  return { app, create }
}

describe('targeted schedule member notifications', () => {
  it('notifies only the newly added member', async () => {
    const { app, create } = createTestApp()

    await notifyScheduleMemberAdded(app, 9, 1, 3)

    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith({
      recipientId: 3,
      actorId: 1,
      type: 'SCHEDULE_MEMBER_ADDED',
      resourceType: 'schedule',
      resourceId: 9,
    })
  })

  it('notifies only a member removed by someone else', async () => {
    const { app, create } = createTestApp()

    await notifyScheduleMemberRemoved(app, 9, 1, 3)

    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith({
      recipientId: 3,
      actorId: 1,
      type: 'SCHEDULE_MEMBER_REMOVED',
      resourceType: 'schedule',
      resourceId: 9,
    })
  })

  it('does not send a misleading notification when a member leaves', async () => {
    const { app, create } = createTestApp()

    await notifyScheduleMemberRemoved(app, 9, 3, 3)

    expect(create).not.toHaveBeenCalled()
  })
})
