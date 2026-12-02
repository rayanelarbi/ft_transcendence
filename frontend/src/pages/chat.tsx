import { MessageCircle, MessageSquarePlus, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useReducer, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import ConversationList from '../components/chat/ConversationList'
import ConversationView from '../components/chat/ConversationView'
import GroupDetailsDialog from '../components/chat/GroupDetailsDialog'
import NewConversationDialog from '../components/chat/NewConversationDialog'
import {
  getConversation,
  listConversations,
  listMessages,
  markConversationRead,
  sendMessage,
  type ConversationSummary,
} from '../services/chatApi'
import { ApiError, isAbortError } from '../services/http'
import { getCurrentUser } from '../services/userApi'
import { chatReducer, initialChatState } from '../utils/chatState'

const PAGE_SIZE = 50

function Chat() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const parsedId = Number(params.conversationId)
  const activeId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null

  const [state, dispatch] = useReducer(chatReducer, initialChatState)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [listError, setListError] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [threadErrors, setThreadErrors] = useState<Set<number>>(() => new Set())
  const [loadingOlderId, setLoadingOlderId] = useState<number | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [newDialogOpen, setNewDialogOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const activeConversation = state.conversations?.find((item) => item.id === activeId) ?? null
  const activeThread = activeId !== null ? state.threads[activeId] : undefined

  const handleSessionError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      navigate('/401', { replace: true })
      return true
    }
    return false
  }, [navigate])

  const loadConversations = useCallback(async (signal?: AbortSignal) => {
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
      if (isAbortError(error) || handleSessionError(error)) return
      setListError(true)
    } finally {
      if (!signal?.aborted) setIsRefreshing(false)
    }
  }, [handleSessionError])

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => loadConversations(controller.signal))
    return () => controller.abort()
  }, [loadConversations])

  // A conversation opened by URL that is not in the list yet (created elsewhere)
  useEffect(() => {
    if (activeId === null || state.conversations === null || activeConversation) return

    const controller = new AbortController()
    getConversation(activeId, controller.signal)
      .then((conversation) => dispatch({ type: 'conversationUpserted', conversation }))
      .catch((error: unknown) => {
        if (isAbortError(error) || handleSessionError(error)) return
        // Not a member, or no such conversation
        navigate('/chat', { replace: true })
      })

    return () => controller.abort()
  }, [activeId, activeConversation, state.conversations, handleSessionError, navigate])

  const loadLatestMessages = useCallback(async (conversationId: number, signal?: AbortSignal) => {
    setThreadErrors((errors) => {
      const next = new Set(errors)
      next.delete(conversationId)
      return next
    })

    try {
      const page = await listMessages(conversationId, { limit: PAGE_SIZE, signal })
      dispatch({ type: 'messagesLoaded', conversationId, ...page, page: 'latest' })
    } catch (error: unknown) {
      if (isAbortError(error) || handleSessionError(error)) return
      setThreadErrors((errors) => new Set(errors).add(conversationId))
    }
  }, [handleSessionError])

  // Opening a conversation: load its messages and mark it read
  const activeIsKnown = activeConversation !== null
  useEffect(() => {
    if (activeId === null || !activeIsKnown) return

    const controller = new AbortController()
    void Promise.resolve().then(() => loadLatestMessages(activeId, controller.signal))
    markConversationRead(activeId)
      .then(() => dispatch({ type: 'conversationRead', conversationId: activeId }))
      .catch(() => undefined)

    return () => controller.abort()
  }, [activeId, activeIsKnown, loadLatestMessages])

  const loadOlderMessages = async () => {
    if (activeId === null || !activeThread?.hasMore || loadingOlderId !== null) return

    const conversationId = activeId
    setLoadingOlderId(conversationId)
    try {
      const page = await listMessages(conversationId, {
        before: activeThread.items[0]?.id,
        limit: PAGE_SIZE,
      })
      dispatch({ type: 'messagesLoaded', conversationId, ...page, page: 'older' })
    } catch (error: unknown) {
      handleSessionError(error)
    } finally {
      setLoadingOlderId(null)
    }
  }

  const handleSend = async (content: string) => {
    if (activeId === null || currentUserId === null) return false

    setSendError(null)
    try {
      const message = await sendMessage(activeId, content)
      dispatch({ type: 'messageReceived', message, currentUserId, activeConversationId: activeId })
      return true
    } catch (error: unknown) {
      if (handleSessionError(error)) return false
      setSendError(error instanceof ApiError && error.status === 403
        ? t('chatPage.input.blocked')
        : t('chatPage.input.sendError'))
      return false
    }
  }

  const handleCreated = (conversation: ConversationSummary) => {
    dispatch({ type: 'conversationUpserted', conversation })
    navigate(`/chat/${conversation.id}`)
  }

  const handleLeft = (conversationId: number) => {
    setDetailsOpen(false)
    dispatch({ type: 'conversationRemoved', conversationId })
    navigate('/chat', { replace: true })
  }

  // Switching conversation clears the previous send error and closes the details
  const [shownId, setShownId] = useState(activeId)
  if (shownId !== activeId) {
    setShownId(activeId)
    setSendError(null)
    setDetailsOpen(false)
  }

  return (
    <main className="mx-auto flex h-[calc(100dvh-9.5rem)] max-w-7xl gap-4 px-2 py-3 sm:px-6 lg:h-[calc(100dvh-8.5rem)] lg:px-8 lg:py-6">
      <h1 className="sr-only">{t('chatPage.title')}</h1>

      {/* On small screens, the list or the conversation: never both */}
      <aside
        className={`${activeId !== null ? 'hidden lg:flex' : 'flex'} w-full min-h-0 flex-col rounded-3xl border border-base-content/10 bg-base-200 lg:w-80 lg:shrink-0`}
        aria-label={t('chatPage.conversations')}
      >
        <div className="flex items-center justify-between gap-2 border-b border-base-content/10 px-4 py-3">
          <h2 className="text-xl">{t('chatPage.conversations')}</h2>
          <div className="flex gap-1">
            <button
              type="button"
              className="btn btn-ghost btn-circle btn-sm"
              aria-label={t('chatPage.refresh')}
              disabled={isRefreshing}
              onClick={() => void loadConversations()}
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-circle btn-sm"
              aria-label={t('chatPage.newConversation')}
              title={t('chatPage.newConversation')}
              onClick={() => setNewDialogOpen(true)}
            >
              <MessageSquarePlus aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-busy={state.conversations === null}>
          {listError && state.conversations === null ? (
            <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center">
              <p className="text-base-content/70">{t('chatPage.error')}</p>
              <button type="button" className="btn btn-sm" onClick={() => void loadConversations()}>
                {t('chatPage.retry')}
              </button>
            </div>
          ) : state.conversations === null || currentUserId === null ? (
            <div className="flex justify-center p-8">
              <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
              <span className="sr-only">{t('chatPage.loading')}</span>
            </div>
          ) : state.conversations.length === 0 ? (
            <p className="p-6 text-center text-sm text-base-content/60">{t('chatPage.empty')}</p>
          ) : (
            <ConversationList conversations={state.conversations} currentUserId={currentUserId} />
          )}
        </div>
      </aside>

      <div
        className={`${activeId !== null ? 'flex' : 'hidden lg:flex'} min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-base-content/10 bg-base-200`}
      >
        {activeConversation && currentUserId !== null ? (
          <ConversationView
            key={activeConversation.id}
            conversation={activeConversation}
            currentUserId={currentUserId}
            thread={activeThread}
            loadError={threadErrors.has(activeConversation.id)}
            isLoadingOlder={loadingOlderId === activeConversation.id}
            sendError={sendError}
            onRetry={() => void loadLatestMessages(activeConversation.id)}
            onLoadOlder={() => void loadOlderMessages()}
            onSend={handleSend}
            onOpenDetails={() => setDetailsOpen(true)}
          />
        ) : activeId !== null ? (
          <div className="flex flex-1 items-center justify-center">
            <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <MessageCircle aria-hidden="true" className="size-12 text-primary/70" />
            <p className="text-base-content/60">{t('chatPage.selectPrompt')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setNewDialogOpen(true)}>
              <MessageSquarePlus aria-hidden="true" className="size-4" />
              {t('chatPage.newConversation')}
            </button>
          </div>
        )}
      </div>

      <NewConversationDialog
        open={newDialogOpen}
        onClose={() => setNewDialogOpen(false)}
        onCreated={handleCreated}
      />

      {detailsOpen && activeConversation?.isGroup && currentUserId !== null && (
        <GroupDetailsDialog
          key={activeConversation.id}
          open
          conversation={activeConversation}
          currentUserId={currentUserId}
          onClose={() => setDetailsOpen(false)}
          onUpdated={(conversation) => dispatch({ type: 'conversationUpserted', conversation })}
          onLeft={handleLeft}
        />
      )}
    </main>
  )
}

export default Chat
