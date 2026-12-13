import { AtSign, Check, MessageCircle, UserPlus, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { FriendSearchUser } from '../services/friendApi'
import UserAvatar from './UserAvatar'

type FriendUserCardProps = {
  user: FriendSearchUser
  isSending: boolean
  isFriend: boolean
  requestSent: boolean
  onAdd: (user: FriendSearchUser) => void
  isOpeningChat: boolean
  onMessage: (userId: number) => void
}

function FriendUserCard({
  user,
  isSending,
  isFriend,
  requestSent,
  onAdd,
  isOpeningChat,
  onMessage,
}: FriendUserCardProps) {
  const { t } = useTranslation()
  const displayedLogin = user.login42 ?? user.username

  return (
    <article className="card border border-base-content/10 bg-base-200 shadow-sm">
      <div className="card-body gap-5 p-5 sm:flex-row sm:items-center">
        <div className="avatar shrink-0">
          <div className="size-16 rounded-2xl bg-base-300 ring-1 ring-primary/30">
            <UserAvatar
              src={user.avatar}
              alt={t('friendsPage.results.avatarAlt', { name: user.username })}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-xl wrap-anywhere">
            <Link
              to={`/users/${user.id}`}
              className="transition-colors hover:text-primary focus-visible:text-primary"
            >
              {user.username}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-base-content/60">
            <AtSign aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 wrap-anywhere">{displayedLogin}</span>
          </p>
          <p className="mt-2 flex items-center gap-2 text-xs text-base-content/50">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${user.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
            />
            {user.isOnline
              ? t('friendsPage.list.online')
              : t('friendsPage.list.offline')}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto">
          <Link
            to={`/users/${user.id}`}
            className="btn btn-ghost w-full sm:w-auto"
          >
            <UserRound aria-hidden="true" className="size-4" />
            {t('friendsPage.actions.viewProfile')}
          </Link>
          <button
            type="button"
            className="btn btn-outline btn-primary w-full sm:w-auto"
            disabled={isOpeningChat}
            aria-label={t('friendsPage.actions.messageAria', { name: user.username })}
            onClick={() => onMessage(user.id)}
          >
            {isOpeningChat ? (
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            ) : (
              <MessageCircle aria-hidden="true" className="size-4" />
            )}
            {t('friendsPage.actions.message')}
          </button>
          <button
            type="button"
            className="btn btn-primary w-full sm:w-auto"
            disabled={isSending || isFriend || requestSent}
            aria-label={t('friendsPage.actions.addAria', { name: user.username })}
            onClick={() => onAdd(user)}
          >
            {isSending ? (
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            ) : isFriend || requestSent ? (
              <Check aria-hidden="true" className="size-4" />
            ) : (
              <UserPlus aria-hidden="true" className="size-4" />
            )}
            {isSending
              ? t('friendsPage.actions.sending')
              : isFriend
                ? t('friendsPage.actions.friend')
                : requestSent
                  ? t('friendsPage.actions.sent')
                  : t('friendsPage.actions.add')}
          </button>
        </div>
      </div>
    </article>
  )
}

export default FriendUserCard
