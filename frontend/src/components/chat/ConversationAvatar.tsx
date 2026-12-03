import { Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ConversationSummary } from '../../services/chatApi'
import { conversationPartner } from '../../utils/chatState'
import UserAvatar from '../UserAvatar'

type ConversationAvatarProps = {
  conversation: ConversationSummary
  currentUserId: number
  size?: 'sm' | 'md'
}

// The other user's avatar for a direct message, a group icon otherwise
function ConversationAvatar({ conversation, currentUserId, size = 'md' }: ConversationAvatarProps) {
  const { t } = useTranslation()
  const partner = conversationPartner(conversation, currentUserId)
  const box = size === 'sm' ? 'size-10' : 'size-12'

  if (!partner) {
    return (
      <div
        className={`${box} flex shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30`}
        aria-hidden="true"
      >
        <Users className="size-5" />
      </div>
    )
  }

  return (
    <div className={`${box} relative shrink-0`}>
      <UserAvatar
        src={partner.avatar}
        alt={t('chatPage.avatarAlt', { name: partner.username })}
        className="h-full w-full rounded-2xl bg-base-300 object-cover ring-1 ring-primary/30"
      />
      <span
        aria-hidden="true"
        className={`absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-base-200 ${partner.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
      />
    </div>
  )
}

export default ConversationAvatar
