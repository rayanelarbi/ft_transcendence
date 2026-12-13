import type {
  NotificationItem,
  NotificationType,
} from '../services/notificationApi'

const deletedChatNotificationTypes = new Set<NotificationType>([
  'CHAT_GROUP_DELETED',
  'CHAT_CONV_DELETED',
  'CHAT_MEMBER_DELETED',
])

export function notificationDestination(notification: NotificationItem) {
  if (deletedChatNotificationTypes.has(notification.type)) return '/chat'

  if (notification.type.startsWith('CHAT_')) {
    return notification.resourceId
      ? `/chat/${notification.resourceId}`
      : '/chat'
  }

  if (
    notification.type.startsWith('TASK_') ||
    notification.type.startsWith('LIST_') ||
    notification.type.startsWith('SCHEDULE_')
  ) {
    return '/planner'
  }

  if (notification.type === 'PROFILE_UPDATED') {
    return notification.actor
      ? `/users/${notification.actor.id}`
      : '/profile'
  }

  return '/friends'
}
