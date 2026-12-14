import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ConversationSummary } from '../../services/chatApi'
import { conversationTitle, senderNameOf } from '../../utils/chatState'
import ConversationAvatar from './ConversationAvatar'

type ConversationListProps = {
  conversations: ConversationSummary[]
  currentUserId: number
}

// Time for today's activity, else a short date
function formatActivity(iso: string, locale: string) {
  const date = new Date(iso)
  const isToday = date.toDateString() === new Date().toDateString()

  return new Intl.DateTimeFormat(
    locale,
    isToday ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' },
  ).format(date)
}

function ConversationList({ conversations, currentUserId }: ConversationListProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage ?? 'en'

  return (
    <ul className="flex flex-col gap-1">
      {conversations.map((conversation) => {
        const title = conversationTitle(conversation, currentUserId)
        const { lastMessage } = conversation
        const prefix = !lastMessage
          ? ''
          : lastMessage.senderId === currentUserId
            ? t('chatPage.youPrefix')
            : conversation.isGroup
              ? `${senderNameOf(conversation, lastMessage)}: `
              : ''
        const hasUnread = conversation.unreadCount > 0

        return (
          <li key={conversation.id}>
            <NavLink
              to={`/chat/${conversation.id}`}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors ${isActive ? 'bg-primary/15' : 'hover:bg-base-300/60'}`
              }
            >
              <ConversationAvatar conversation={conversation} currentUserId={currentUserId} />

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`truncate ${hasUnread ? 'font-bold' : 'font-semibold'}`}>{title}</p>
                  <span className="shrink-0 text-xs text-base-content/50">
                    {formatActivity(conversation.lastMessageAt ?? conversation.createdAt, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`truncate text-sm ${hasUnread ? 'text-base-content' : 'text-base-content/60'}`}
                  >
                    {lastMessage
                      ? `${prefix}${lastMessage.content}`
                      : t('chatPage.noMessagesPreview')}
                  </p>
                  {hasUnread && (
                    <span className="badge badge-primary badge-sm shrink-0">
                      {conversation.unreadCount}
                      <span className="sr-only">
                        {t('chatPage.unreadCount', { count: conversation.unreadCount })}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

export default ConversationList
