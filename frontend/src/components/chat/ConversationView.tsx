import { ArrowLeft, Ban, Info, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ConversationSummary } from '../../services/chatApi'
import { conversationPartner, conversationTitle, type MessageThread } from '../../utils/chatState'
import BlockUserDialog from './BlockUserDialog'
import { useChat } from './chatContext'
import ConversationAvatar from './ConversationAvatar'
import MessageInput from './MessageInput'
import MessageList from './MessageList'

type ConversationViewProps = {
  conversation: ConversationSummary
  currentUserId: number
  thread: MessageThread | undefined
  loadError: boolean
  isLoadingOlder: boolean
  sendError: string | null
  onRetry: () => void
  onLoadOlder: () => void
  onSend: (content: string) => Promise<boolean>
  onTyping: () => void
  // Other members typing right now
  typingNames: string[]
  // The live connection is down: new messages show up after it comes back
  isOffline: boolean
  onOpenDetails: () => void
  onDelete: (conversationId: number) => Promise<boolean>
}

function ConversationView({
  conversation,
  currentUserId,
  thread,
  loadError,
  isLoadingOlder,
  sendError,
  onRetry,
  onLoadOlder,
  onSend,
  onTyping,
  typingNames,
  isOffline,
  onOpenDetails,
  onDelete,
}: ConversationViewProps) {
  const { t } = useTranslation()
  const { blockedIds, unblock } = useChat()
  const [blockDialogOpen, setBlockDialogOpen] = useState(false)
  const [isUnblocking, setIsUnblocking] = useState(false)
  const [unblockError, setUnblockError] = useState(false)
  const partner = conversationPartner(conversation, currentUserId)
  const partnerBlocked = partner !== null && blockedIds.has(partner.id)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)

  const handleUnblock = async () => {
    if (!partner) return
    setIsUnblocking(true)
    setUnblockError(false)
    try {
      await unblock(partner.id)
    } catch {
      setUnblockError(true)
    } finally {
      setIsUnblocking(false)
    }
  }

  const handleDelete = async () => {
    const confirmed = window.confirm(t('chatPage.delete.confirm'))

    if (!confirmed) return

    setIsDeleting(true)
    setDeleteError(false)

    try {
      const success = await onDelete(conversation.id)

      if (!success) {
        setDeleteError(true)
      }
    } catch {
      setDeleteError(true)
    } finally {
      setIsDeleting(false)
    }
  }

  const subtitle = partner
    ? partner.isOnline
      ? t('chatPage.online')
      : t('chatPage.offline')
    : t('chatPage.membersCount', { count: conversation.members.length })

  return (
    <section
      className="flex h-full min-h-0 flex-col"
      aria-label={conversationTitle(conversation, currentUserId)}
    >
      <header className="flex items-center gap-3 border-b border-base-content/10 px-3 py-3 sm:px-5">
        <Link
          to="/chat"
          className="btn btn-ghost btn-circle btn-sm lg:hidden"
          aria-label={t('chatPage.back')}
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        {partner ? (
          // A direct message: the header opens the other user's profile
          <Link
            to={`/users/${partner.id}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl hover:opacity-80"
            aria-label={t('chatPage.viewProfile', { name: partner.username })}
          >
            <ConversationAvatar
              conversation={conversation}
              currentUserId={currentUserId}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl">{conversationTitle(conversation, currentUserId)}</h2>
              <p className="text-xs text-base-content/55">{subtitle}</p>
            </div>
          </Link>
        ) : (
          <>
            <ConversationAvatar
              conversation={conversation}
              currentUserId={currentUserId}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl">{conversationTitle(conversation, currentUserId)}</h2>
              <p className="text-xs text-base-content/55">{subtitle}</p>
            </div>
          </>
        )}
        {partner && !partnerBlocked && (
          <button
            type="button"
            className="btn btn-ghost btn-circle"
            aria-label={t('chatPage.block.blockAria', { name: partner.username })}
            title={t('chatPage.block.blockAria', { name: partner.username })}
            onClick={() => setBlockDialogOpen(true)}
          >
            <Ban aria-hidden="true" className="size-5" />
          </button>
        )}

        {partner && (
          <button
            type="button"
            className="btn btn-ghost btn-circle text-error"
            aria-label={t('chatPage.delete.button')}
            title={t('chatPage.delete.button')}
            disabled={isDeleting}
            onClick={() => void handleDelete()}
          >
            {isDeleting ? (
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            ) : (
              <Trash2 aria-hidden="true" className="size-5" />
            )}
          </button>
        )}

        {conversation.isGroup && (
          <button
            type="button"
            className="btn btn-ghost btn-circle"
            aria-label={t('chatPage.details.open')}
            onClick={onOpenDetails}
          >
            <Info aria-hidden="true" className="size-5" />
          </button>
        )}
      </header>

      {deleteError && (
        <p role="alert" className="px-5 py-2 text-sm text-error">
          {t('chatPage.delete.error')}
        </p>
      )}
      {loadError && !thread ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-base-content/70">{t('chatPage.messages.error')}</p>
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            {t('chatPage.retry')}
          </button>
        </div>
      ) : !thread ? (
        <div className="flex flex-1 items-center justify-center">
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
          <span className="sr-only">{t('chatPage.messages.loading')}</span>
        </div>
      ) : (
        <MessageList
          messages={thread.items}
          conversation={conversation}
          currentUserId={currentUserId}
          hasMore={thread.hasMore}
          isLoadingOlder={isLoadingOlder}
          onLoadOlder={onLoadOlder}
        />
      )}

      <p className="min-h-5 px-5 text-xs text-base-content/55" aria-live="polite">
        {typingNames.length === 1
          ? t('chatPage.typing.one', { name: typingNames[0] })
          : typingNames.length > 1
            ? t('chatPage.typing.many', { names: typingNames.join(', ') })
            : null}
      </p>

      {isOffline && (
        <p
          role="status"
          className="flex items-center gap-2 bg-warning/15 px-5 py-1.5 text-xs text-warning"
        >
          <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          {t('chatPage.reconnecting')}
        </p>
      )}

      {partner && partnerBlocked ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-base-content/10 px-5 py-4"
        >
          <p className="text-sm text-base-content/70">
            {t('chatPage.block.banner', { name: partner.username })}
          </p>
          <div className="flex items-center gap-3">
            {unblockError && (
              <span role="alert" className="text-sm text-error">
                {t('chatPage.block.error')}
              </span>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isUnblocking}
              onClick={() => void handleUnblock()}
            >
              {isUnblocking && (
                <span className="loading loading-spinner loading-xs" aria-hidden="true" />
              )}
              {t('chatPage.block.unblock')}
            </button>
          </div>
        </div>
      ) : !conversation.isGroup && !partner ? (
        // The other account was deleted: the messages stay, as history
        <p
          role="status"
          className="border-t border-base-content/10 px-5 py-4 text-sm text-base-content/70"
        >
          {t('chatPage.input.partnerDeleted')}
        </p>
      ) : conversation.isBlocked ? (
        // The other user blocked me: the reason is not shown
        <p
          role="status"
          className="border-t border-base-content/10 px-5 py-4 text-sm text-base-content/70"
        >
          {t('chatPage.block.closed')}
        </p>
      ) : (
        <MessageInput onSend={onSend} onTyping={onTyping} error={sendError} />
      )}

      {partner && (
        <BlockUserDialog
          open={blockDialogOpen}
          user={partner}
          onClose={() => setBlockDialogOpen(false)}
        />
      )}
    </section>
  )
}

export default ConversationView
