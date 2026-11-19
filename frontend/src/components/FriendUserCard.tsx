import { AtSign, Check, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { FriendSearchUser } from '../services/friendApi'
import UserAvatar from './UserAvatar'

type FriendUserCardProps = {
  user: FriendSearchUser
  isSending: boolean
  isFriend: boolean
  requestSent: boolean
  onAdd: (user: FriendSearchUser) => void
}

function FriendUserCard({
  user,
  isSending,
  isFriend,
  requestSent,
  onAdd,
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
          <h3 className="truncate text-xl">{user.username}</h3>
          <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-base-content/60">
            <AtSign aria-hidden="true" className="size-4 shrink-0" />
            {displayedLogin}
          </p>
        </div>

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
    </article>
  )
}

export default FriendUserCard
