import { apiRequest } from './http'

export const notificationTypes = [
  'FRIEND_REQUEST_RECEIVED',
  'FRIEND_REQUEST_ACCEPTED',
  'FRIEND_REQUEST_REJECTED',
  'FRIEND_REQUEST_CANCELLED',
  'FRIEND_REMOVED',
  'CHAT_MESSAGE_RECEIVED',
  'PROFILE_UPDATED',
  'TASK_CREATED',
  'TASK_UPDATED',
  'TASK_DUE_DATE_UPDATED',
  'TASK_REORDERED',
  'TASK_DELETED',
  'LIST_RENAMED',
  'LIST_DELETED',
  'LIST_SEND',
  'LIST_PERMS_UPDATED',
  'TASK_MEMBER_ADDED',
  'SCHEDULE_UPDATED',
  'SCHEDULE_DELETED',
  'SCHEDULE_MEMBER_ADDED',
  'SCHEDULE_MEMBER_REMOVED',
  'SCHEDULE_EVENT_CREATED',
  'SCHEDULE_EVENT_UPDATED',
  'SCHEDULE_EVENT_DELETED',
  'CHAT_MEMBER_ADDED',
  'CHAT_CONVERSATION_CREATED',
  'CHAT_GROUP_CREATED',
  'CHAT_GROUP_RENAMED',
  'CHAT_MEMBER_LEFT',
  'CHAT_MEMBER_DELETED',
  'CHAT_ADMIN_GRANTED',
  'CHAT_ADMIN_REVOKED',
  'CHAT_GROUP_DELETED',
  'CHAT_CONV_DELETED',
] as const

export type NotificationType = (typeof notificationTypes)[number]

export type NotificationActor = {
  id: number
  username: string
  login42: string | null
  avatar: string
  isOnline: boolean
}

export type NotificationItem = {
  id: number
  type: NotificationType
  resourceType: string | null
  resourceId: number | null
  isRead: boolean
  createdAt: string
  actor: NotificationActor | null
}

type NotificationListResponse = {
  notifications: NotificationItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function getNotifications(signal?: AbortSignal) {
  return apiRequest<NotificationListResponse>(
    '/notifications?page=1&limit=20',
    { signal },
  )
}

export function getUnreadNotificationCount(signal?: AbortSignal) {
  return apiRequest<{ unreadCount: number }>(
    '/notifications/unread-count',
    { signal },
  )
}

export function markNotificationRead(notificationId: number) {
  return apiRequest<{ notification: NotificationItem }>(
    `/notifications/${notificationId}/read`,
    { method: 'PATCH' },
  )
}

export function markAllNotificationsRead() {
  return apiRequest<{ updatedCount: number }>('/notifications/read-all', {
    method: 'PATCH',
  })
}
