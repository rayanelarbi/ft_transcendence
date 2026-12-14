import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { ChatMessage, ConversationSummary } from '../../services/chatApi'
import { isSameDay, readersOf, senderNameOf, startsMessageBlock } from '../../utils/chatState'

type MessageListProps = {
  messages: ChatMessage[]
  conversation: ConversationSummary
  currentUserId: number
  hasMore: boolean
  isLoadingOlder: boolean
  onLoadOlder: () => void
}

// Distance from the bottom under which the list follows new messages
const FOLLOW_THRESHOLD_PX = 120

function MessageList({
  messages,
  conversation,
  currentUserId,
  hasMore,
  isLoadingOlder,
  onLoadOlder,
}: MessageListProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'
  const scrollerRef = useRef<HTMLDivElement>(null)
  // What the list looked like at the last render, to place the scroll after a change
  const snapshot = useRef<{
    firstId?: number
    lastId?: number
    scrollHeight: number
    nearBottom: boolean
  }>({
    scrollHeight: 0,
    nearBottom: true,
  })

  const { isGroup } = conversation
  // Read receipts go under my latest message only
  const lastMine = messages.findLast((message) => message.senderId === currentUserId)
  const readers = lastMine ? readersOf(conversation, lastMine, currentUserId) : []
  const receipt =
    readers.length === 0
      ? null
      : isGroup
        ? t('chatPage.messages.seenBy', { count: readers.length })
        : t('chatPage.messages.seen')

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const previous = snapshot.current
    const first = messages[0]
    const last = messages.at(-1)

    if (
      previous.lastId === undefined ||
      (last?.id !== previous.lastId && (previous.nearBottom || last?.senderId === currentUserId))
    ) {
      // First load, or a new message while reading the end (or sent by me)
      scroller.scrollTop = scroller.scrollHeight
    } else if (first?.id !== previous.firstId) {
      // Older messages added on top: keep the same messages on screen
      scroller.scrollTop += scroller.scrollHeight - previous.scrollHeight
    } else if (previous.nearBottom) {
      // Something grew at the end (a read receipt): stay at the bottom
      scroller.scrollTop = scroller.scrollHeight
    }

    snapshot.current = {
      firstId: first?.id,
      lastId: last?.id,
      scrollHeight: scroller.scrollHeight,
      nearBottom:
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < FOLLOW_THRESHOLD_PX,
    }
  }, [messages, currentUserId, receipt])

  const handleScroll = () => {
    const scroller = scrollerRef.current
    if (!scroller) return

    snapshot.current.scrollHeight = scroller.scrollHeight
    snapshot.current.nearBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < FOLLOW_THRESHOLD_PX

    if (scroller.scrollTop < 80 && hasMore && !isLoadingOlder) onLoadOlder()
  }

  const dayLabel = (iso: string) => {
    const date = new Date(iso)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)

    if (isSameDay(iso, new Date().toISOString())) return t('chatPage.messages.today')
    if (date.toDateString() === yesterday.toDateString()) return t('chatPage.messages.yesterday')
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
  }

  const timeOf = (iso: string) =>
    new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-3 py-4 sm:px-5"
      role="log"
      aria-live="polite"
      aria-relevant="additions"
    >
      {hasMore && (
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={isLoadingOlder}
            onClick={onLoadOlder}
          >
            {isLoadingOlder && (
              <span className="loading loading-spinner loading-xs" aria-hidden="true" />
            )}
            {t('chatPage.messages.loadOlder')}
          </button>
        </div>
      )}

      {messages.length === 0 && (
        <p className="py-12 text-center text-base-content/60">{t('chatPage.messages.empty')}</p>
      )}

      <ol className="flex flex-col">
        {messages.map((message, index) => {
          const previous = messages[index - 1]
          const mine = message.senderId === currentUserId
          const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt)
          const newBlock = startsMessageBlock(previous, message)

          return (
            <li key={message.id} className={newBlock ? 'mt-3' : 'mt-0.5'}>
              {newDay && (
                <div className="my-4 flex items-center gap-3 text-xs text-base-content/50">
                  <span className="h-px flex-1 bg-base-content/10" />
                  {dayLabel(message.createdAt)}
                  <span className="h-px flex-1 bg-base-content/10" />
                </div>
              )}

              <div className={`flex flex-col wrap-anywhere ${mine ? 'items-end' : 'items-start'}`}>
                {newBlock && (
                  <p className="mb-1 px-1 text-xs text-base-content/50">
                    {!mine && isGroup && (
                      <Link
                        to={`/users/${message.senderId}`}
                        className="mr-2 font-semibold text-base-content/80 hover:underline"
                      >
                        {senderNameOf(conversation, message)}
                      </Link>
                    )}
                    <time dateTime={message.createdAt}>{timeOf(message.createdAt)}</time>
                  </p>
                )}
                <p
                  className={`max-w-[85%] rounded-2xl px-4 py-2 whitespace-pre-wrap wrap-anywhere sm:max-w-[70%] ${mine ? 'bg-primary text-primary-content' : 'bg-base-300'}`}
                >
                  {message.content}
                </p>
                {message === lastMine && receipt && (
                  <p
                    className="mt-0.5 px-1 text-xs text-base-content/50"
                    title={
                      isGroup ? readers.map((reader) => reader.username).join(', ') : undefined
                    }
                  >
                    {receipt}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default MessageList
