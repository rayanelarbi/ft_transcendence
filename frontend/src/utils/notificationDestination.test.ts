import { describe, expect, it } from 'vitest'
import type {
  NotificationItem,
  NotificationType,
} from '../services/notificationApi'
import { notificationDestination } from './notificationDestination'

function createNotification(
  type: NotificationType,
  resourceId: number | null = 42,
): NotificationItem {
  return {
    id: 1,
    type,
    resourceType: 'conversation',
    resourceId,
    isRead: false,
    createdAt: new Date(0).toISOString(),
    actor: null,
  }
}

describe('notificationDestination', () => {
  it.each([
    'CHAT_GROUP_DELETED',
    'CHAT_CONV_DELETED',
    'CHAT_MEMBER_DELETED',
  ] as const)('sends %s to the chat list', (type) => {
    expect(notificationDestination(createNotification(type))).toBe('/chat')
  })

  it('keeps active chat notifications linked to their conversation', () => {
    expect(
      notificationDestination(createNotification('CHAT_MESSAGE_RECEIVED')),
    ).toBe('/chat/42')
  })
})
