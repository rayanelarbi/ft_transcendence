import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { refreshSession } from '../../services/authApi'
import Conf from '../../config'
import { blockUser, listBlocks, unblockUser, type BlockedUser } from '../../services/blockApi'
import {
  type ChatUser,
  getConversation,
  listConversations,
  listMessages,
  markConversationRead,
} from '../../services/chatApi'
import { ChatSocket, type ChatSocketEvent, type SocketStatus } from '../../services/chatSocket'
import { ApiError, isAbortError } from '../../services/http'
import { showPeerlyToast } from '../../services/toast'
import { getCurrentUser } from '../../services/userApi'
import { chatReducer, initialChatState, totalUnread } from '../../utils/chatState'
import { ChatContext, type ChatContextValue } from './chatContext'

// A typing user is shown for this long after their last typing event
const TYPING_VISIBLE_MS = 4_000
const PAGE_SIZE = 50

type TypingExpiries = Record<number, Record<number, number>>

// Chat state and socket for every signed-in page: the header shows the unread
// count, and the chat page keeps its conversations when the user comes back.
function ChatProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [state, dispatch] = useReducer(chatReducer, initialChatState)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [listError, setListError] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('stopped')
  const [notificationRevision, setNotificationRevision] = useState(0)
  const [friendsRevision, setFriendsRevision] = useState(0)
  const [typingExpiries, setTypingExpiries] = useState<TypingExpiries>({})
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[] | null>(null)
  const [socket] = useState(
    () =>
      new ChatSocket({
        url: `${Conf.BACKEND_URL.replace(/^http/, 'ws')}/chat/ws`,
        refreshSession,
      }),
  )

  // Read by the socket listener, which is attached once
  const stateRef = useRef(state)
  const currentUserIdRef = useRef(currentUserId)
  const activeIdRef = useRef<number | null>(null)
  // Changes with the language: kept out of the socket effect so switching
  // language does not restart the socket
  const tRef = useRef(t)
  useEffect(() => {
    stateRef.current = state
    currentUserIdRef.current = currentUserId
    tRef.current = t
  })

  const reloadConversations = useCallback(
    async (signal?: AbortSignal) => {
      setIsRefreshing(true)
      setListError(false)

      try {
        const [user, conversations] = await Promise.all([
          getCurrentUser(signal),
          listConversations(signal),
        ])
        setCurrentUserId(user.id)
        dispatch({ type: 'conversationsLoaded', conversations })
      } catch (error: unknown) {
        if (isAbortError(error)) return
        if (error instanceof ApiError && error.status === 401) {
          navigate('/401', { replace: true })
          return
        }
        setListError(true)
      } finally {
        if (!signal?.aborted) setIsRefreshing(false)
      }
    },
    [navigate],
  )

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => reloadConversations(controller.signal))
    return () => controller.abort()
  }, [reloadConversations])

  const reloadBlocks = useCallback(async (signal?: AbortSignal) => {
    try {
      setBlockedUsers(await listBlocks(signal))
    } catch {
      // Kept as it was: the next change or reconnection loads it again
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => reloadBlocks(controller.signal))
    return () => controller.abort()
  }, [reloadBlocks])

  // Loads conversations and the open thread again: blocking changes which
  // messages and unread counts the backend returns
  const resync = useCallback(() => {
    void reloadConversations()
    const activeId = activeIdRef.current
    // The conversation on screen keeps its messages until the fresh page replaces
    // them: no spinner in between, and nothing stuck if the request fails
    dispatch({ type: 'threadsCleared', keep: activeId })
    if (activeId !== null) {
      listMessages(activeId, { limit: PAGE_SIZE })
        .then((page) =>
          dispatch({ type: 'messagesLoaded', conversationId: activeId, ...page, page: 'replace' }),
        )
        .catch(() => undefined)
    }
  }, [reloadConversations])

  // After a block change: the server pushes blocks:updated to every open tab,
  // this one included, which reloads everything once. Without an open socket,
  // this tab reloads by itself.
  const afterBlockChange = useCallback(() => {
    if (socket.status !== 'open') resync()
  }, [socket, resync])

  // A session that ended goes to /401; any other error is the caller's to show
  const handleBlockError = useCallback(
    (error: unknown, harmlessStatus: number) => {
      if (error instanceof ApiError && error.status === harmlessStatus) return
      if (error instanceof ApiError && error.status === 401) navigate('/401', { replace: true })
      throw error
    },
    [navigate],
  )

  const block = useCallback(
    async (user: ChatUser) => {
      try {
        await blockUser(user.id)
      } catch (error: unknown) {
        // 409: already blocked, nothing to change
        handleBlockError(error, 409)
      }
      setBlockedUsers((current) =>
        current?.some((item) => item.user.id === user.id)
          ? current
          : [{ blockedAt: new Date().toISOString(), user }, ...(current ?? [])],
      )
      afterBlockChange()
    },
    [afterBlockChange, handleBlockError],
  )

  const unblock = useCallback(
    async (userId: number) => {
      try {
        await unblockUser(userId)
      } catch (error: unknown) {
        // 404: not blocked anymore, nothing to change
        handleBlockError(error, 404)
      }
      setBlockedUsers((current) => current?.filter((item) => item.user.id !== userId) ?? current)
      afterBlockChange()
    },
    [afterBlockChange, handleBlockError],
  )

  // Fetches a conversation again after a change; drops it when no longer a member
  const refreshConversation = useCallback(async (conversationId: number) => {
    try {
      dispatch({
        type: 'conversationUpserted',
        conversation: await getConversation(conversationId),
      })
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 404) {
        dispatch({ type: 'conversationRemoved', conversationId })
      }
    }
  }, [])

  const isOnScreen = (conversationId: number) =>
    activeIdRef.current === conversationId && document.visibilityState === 'visible'

  useEffect(() => {
    const typingTimers = new Set<ReturnType<typeof setTimeout>>()

    const clearTyping = (conversationId: number, userId: number) => {
      setTypingExpiries((current) => {
        if (!current[conversationId]?.[userId]) return current
        const users = { ...current[conversationId] }
        delete users[userId]
        return { ...current, [conversationId]: users }
      })
    }

    const handle = (event: ChatSocketEvent) => {
      switch (event.type) {
        case 'status':
          setSocketStatus(event.status)
          if (event.status === 'open') setFriendsRevision((revision) => revision + 1)
          return

        case 'friends:updated':
          setFriendsRevision((revision) => revision + 1)
          setNotificationRevision((revision) => revision + 1)
          return

        // Signed out from another device, or the password was changed there
        case 'sessionEnded':
          navigate('/login', { replace: true })
          return

        case 'reconnected':
          // Events were missed while the socket was down: load everything again
          resync()
          void reloadBlocks()
          return

        // A block changed, maybe from another tab: which messages I see changes too
        case 'blocks:updated':
          void reloadBlocks()
          resync()
          return

        case 'message:new': {
          const { message } = event
          const userId = currentUserIdRef.current
          if (userId === null) return

          clearTyping(message.conversationId, message.senderId)
          const known = stateRef.current.conversations?.some(
            (item) => item.id === message.conversationId,
          )
          const onScreen = isOnScreen(message.conversationId)

          dispatch({
            type: 'messageReceived',
            message,
            currentUserId: userId,
            activeConversationId: onScreen ? message.conversationId : null,
          })

          if (message.senderId !== userId) {
            setNotificationRevision((current) => current + 1)
            if (!onScreen) {
              const t = tRef.current
              showPeerlyToast({
                title: t('notifications.title'),
                message: t('notifications.types.CHAT_MESSAGE_RECEIVED', {
                  name: message.senderName,
                }),
              })
            }
          }

          if (!known) void refreshConversation(message.conversationId)
          if (onScreen && message.senderId !== userId) {
            markConversationRead(message.conversationId).catch(() => undefined)
          }
          return
        }

        case 'conversation:updated':
          void refreshConversation(event.conversationId)
          return

        case 'conversation:read': {
          const userId = currentUserIdRef.current
          if (userId === null) return
          dispatch({ ...event, type: 'memberRead', currentUserId: userId })
          return
        }

        case 'conversation:deleted':
        case 'conversation:removed': {
          const remove = () =>
            dispatch({ type: 'conversationRemoved', conversationId: event.conversationId })
          setNotificationRevision((revision) => revision + 1)
          if (activeIdRef.current === event.conversationId) {
            // Leave the thread first so it does not fetch the removed conversation.
            void Promise.resolve(navigate('/chat', { replace: true })).then(remove, remove)
          } else {
            remove()
          }
          return
        }

        case 'typing': {
          const { conversationId, userId } = event
          if (userId === currentUserIdRef.current) return

          setTypingExpiries((current) => ({
            ...current,
            [conversationId]: {
              ...current[conversationId],
              [userId]: Date.now() + TYPING_VISIBLE_MS,
            },
          }))
          const timer = setTimeout(() => {
            typingTimers.delete(timer)
            setTypingExpiries((current) => {
              const expiry = current[conversationId]?.[userId]
              if (!expiry || expiry > Date.now()) return current
              const users = { ...current[conversationId] }
              delete users[userId]
              return { ...current, [conversationId]: users }
            })
          }, TYPING_VISIBLE_MS + 50)
          typingTimers.add(timer)
        }
      }
    }

    const unsubscribe = socket.subscribe(handle)
    socket.start()

    // Back online or back on the tab: reconnect without waiting for the next retry,
    // and read the conversation on screen
    const resume = () => {
      if (document.visibilityState !== 'visible') return
      socket.retryNow()
      const activeId = activeIdRef.current
      const conversation = stateRef.current.conversations?.find((item) => item.id === activeId)
      if (activeId !== null && conversation && conversation.unreadCount > 0) {
        markConversationRead(activeId)
          .then(() => dispatch({ type: 'conversationRead', conversationId: activeId }))
          .catch(() => undefined)
      }
    }
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', resume)

    return () => {
      for (const timer of typingTimers) clearTimeout(timer)
      unsubscribe()
      socket.stop()
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [socket, resync, reloadBlocks, refreshConversation, navigate])

  const typing = useMemo(() => {
    const result: Record<number, number[]> = {}
    for (const [conversationId, users] of Object.entries(typingExpiries)) {
      const ids = Object.keys(users).map(Number)
      if (ids.length > 0) result[Number(conversationId)] = ids
    }
    return result
  }, [typingExpiries])

  const blockedIds = useMemo(
    () => new Set((blockedUsers ?? []).map((item) => item.user.id)),
    [blockedUsers],
  )

  const value = useMemo<ChatContextValue>(
    () => ({
      state,
      dispatch,
      currentUserId,
      listError,
      isRefreshing,
      reloadConversations: () => reloadConversations(),
      socketStatus,
      typing,
      sendTyping: (conversationId) => socket.sendTyping(conversationId),
      setActiveConversation: (conversationId) => {
        activeIdRef.current = conversationId
      },
      unreadTotal: totalUnread(state.conversations),
      notificationRevision,
      friendsRevision,
      blockedUsers,
      blockedIds,
      block,
      unblock,
    }),
    [
      state,
      currentUserId,
      listError,
      isRefreshing,
      reloadConversations,
      socketStatus,
      typing,
      socket,
      notificationRevision,
      friendsRevision,
      blockedUsers,
      blockedIds,
      block,
      unblock,
    ],
  )

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

export default ChatProvider
