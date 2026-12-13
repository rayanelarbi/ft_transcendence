import { Bell, CheckCheck, LoaderCircle } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
  type NotificationType,
} from '../services/notificationApi'
import { isAbortError } from '../services/http'
import { showPeerlyToast } from '../services/toast'
import UserAvatar from './UserAvatar'
import { useChat } from './chat/chatContext'

const POLLING_INTERVAL = 30_000

function notificationDestination(notification: NotificationItem) {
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

function NotificationMenu() {
  const { i18n, t } = useTranslation()
  const { notificationRevision } = useChat()
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const knownNotificationIdsRef = useRef<Set<number> | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [hasError, setHasError] = useState(false)

  const notificationText = useCallback(
    (type: NotificationType, actorName: string) =>
      t(`notifications.types.${type}`, { name: actorName }),
    [t],
  )

  const rememberAndToastNotifications = useCallback(
    (items: NotificationItem[]) => {
      const knownIds = knownNotificationIdsRef.current

      if (knownIds === null) {
        knownNotificationIdsRef.current = new Set(
          items.map((notification) => notification.id),
        )
        return
      }

      const newNotifications = items
        .filter(
          (notification) =>
            !notification.isRead &&
            !knownIds.has(notification.id) &&
            notification.type !== 'CHAT_MESSAGE_RECEIVED',
        )
        .reverse()

      newNotifications.forEach((notification) => {
        const actorName =
          notification.actor?.username ?? t('notifications.system')

        showPeerlyToast({
          title: t('notifications.title'),
          message: notificationText(notification.type, actorName),
        })
      })

      items.forEach((notification) => knownIds.add(notification.id))
    },
    [notificationText, t],
  )

  const refreshNotificationFeed = useCallback(
    async (signal?: AbortSignal) => {
      const response = await getNotifications(signal)
      rememberAndToastNotifications(response.notifications)
      setNotifications(response.notifications)
    },
    [rememberAndToastNotifications],
  )

  const refreshUnreadCount = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await getUnreadNotificationCount(signal)
      setUnreadCount(response.unreadCount)
    } catch (error) {
      if (!isAbortError(error)) {
        setHasError(true)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const refreshNotifications = () => {
      void refreshUnreadCount(controller.signal)
      void refreshNotificationFeed(controller.signal).catch((error) => {
        if (!isAbortError(error)) {
          setHasError(true)
        }
      })
    }

    const initialRefreshId = window.setTimeout(
      refreshNotifications,
      0,
    )
    const intervalId = window.setInterval(
      refreshNotifications,
      POLLING_INTERVAL,
    )

    return () => {
      controller.abort()
      window.clearTimeout(initialRefreshId)
      window.clearInterval(intervalId)
    }
  }, [refreshNotificationFeed, refreshUnreadCount])

  useEffect(() => {
    if (notificationRevision === 0) return

    const controller = new AbortController()
    const refreshId = window.setTimeout(() => {
      void refreshUnreadCount(controller.signal)
      void refreshNotificationFeed(controller.signal).catch((error) => {
        if (!isAbortError(error)) {
          setHasError(true)
        }
      })
    }, 0)

    return () => {
      controller.abort()
      window.clearTimeout(refreshId)
    }
  }, [notificationRevision, refreshNotificationFeed, refreshUnreadCount])

  useEffect(() => {
    if (!isOpen) return

    const controller = new AbortController()

    const loadNotifications = async () => {
      setIsLoading(true)
      setHasError(false)

      try {
        await refreshNotificationFeed(controller.signal)
      } catch (error) {
        if (!isAbortError(error)) {
          setHasError(true)
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadNotifications()
    return () => controller.abort()
  }, [isOpen, notificationRevision, refreshNotificationFeed])

  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage ?? 'en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(date))

  const handleNotificationClick = async (notification: NotificationItem) => {
    if (!notification.isRead) {
      try {
        const response = await markNotificationRead(notification.id)
        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id ? response.notification : item,
          ),
        )
        setUnreadCount((current) => Math.max(0, current - 1))
      } catch {
        setHasError(true)
      }
    }

    setIsOpen(false)
    navigate(notificationDestination(notification))
  }

  const handleMarkAllRead = async () => {
    setIsMarkingAll(true)
    setHasError(false)

    try {
      await markAllNotificationsRead()
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      )
      setUnreadCount(0)
    } catch {
      setHasError(true)
    } finally {
      setIsMarkingAll(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="btn btn-ghost btn-square relative"
        aria-label={t('notifications.open')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={t('notifications.open')}
        onClick={() => setIsOpen((current) => !current)}
      >
        <Bell aria-hidden="true" className="size-5" />
        {unreadCount > 0 && (
          <span className="badge badge-primary badge-sm absolute -top-1 -right-1 min-w-5 px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          className="absolute top-full right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-base-content/10 bg-base-200 shadow-2xl"
          aria-label={t('notifications.title')}
        >
          <header className="flex items-center justify-between gap-3 border-b border-base-content/10 px-4 py-3">
            <div>
              <h2 className="font-semibold text-base-content">
                {t('notifications.title')}
              </h2>
              <p className="text-xs text-base-content/60">
                {t('notifications.unread', { count: unreadCount })}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={unreadCount === 0 || isMarkingAll}
              onClick={handleMarkAllRead}
            >
              {isMarkingAll ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <CheckCheck aria-hidden="true" className="size-4" />
              )}
              <span className="hidden sm:inline">
                {t('notifications.markAllRead')}
              </span>
            </button>
          </header>

          <div className="max-h-96 overflow-y-auto" role="menu">
            {isLoading && (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-base-content/60">
                <LoaderCircle
                  aria-hidden="true"
                  className="size-5 animate-spin"
                />
                {t('notifications.loading')}
              </div>
            )}

            {!isLoading && hasError && (
              <p className="p-6 text-center text-sm text-error">
                {t('notifications.error')}
              </p>
            )}

            {!isLoading && !hasError && notifications.length === 0 && (
              <p className="p-8 text-center text-sm text-base-content/60">
                {t('notifications.empty')}
              </p>
            )}

            {!isLoading &&
              notifications.map((notification) => {
                const actorName =
                  notification.actor?.username ?? t('notifications.system')

                return (
                  <button
                    key={notification.id}
                    type="button"
                    role="menuitem"
                    className={`flex w-full items-start gap-3 border-b border-base-content/10 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-base-300 ${
                      notification.isRead ? '' : 'bg-primary/5'
                    }`}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    {notification.actor ? (
                      <UserAvatar
                        src={notification.actor.avatar}
                        alt={actorName}
                        className="size-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Bell aria-hidden="true" className="size-5" />
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-base-content">
                        {notificationText(notification.type, actorName)}
                      </span>
                      <time
                        className="mt-1 block text-xs text-base-content/50"
                        dateTime={notification.createdAt}
                      >
                        {formatDate(notification.createdAt)}
                      </time>
                    </span>

                    {!notification.isRead && (
                      <span
                        className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                        aria-label={t('notifications.unreadIndicator')}
                      />
                    )}
                  </button>
                )
              })}
          </div>
        </section>
      )}
    </div>
  )
}

export default NotificationMenu
