import { AtSign, Undo2, UserRound, X, Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { PendingFriendRequest } from '../services/friendApi'
import UserAvatar from './UserAvatar'

type FriendRequestCardBaseProps = {
  request: PendingFriendRequest
  isProcessing: boolean
}

type IncomingFriendRequestCardProps = FriendRequestCardBaseProps & {
  direction: 'incoming'
  onAccept: (request: PendingFriendRequest) => void
  onReject: (request: PendingFriendRequest) => void
}

type OutgoingFriendRequestCardProps = FriendRequestCardBaseProps & {
  direction: 'outgoing'
  onCancel: (request: PendingFriendRequest) => void
}

type FriendRequestCardProps =
  | IncomingFriendRequestCardProps
  | OutgoingFriendRequestCardProps

function FriendRequestCard(props: FriendRequestCardProps) {
  const { t } = useTranslation()
  const { request, direction, isProcessing } = props
  const { user } = request
  const displayedLogin = user.login42 ?? user.username

  return (
    <article className="rounded-2xl border border-base-content/10 bg-base-300 p-4">
      <div className="flex items-center gap-3">
        <div className="avatar shrink-0">
          <div className="size-12 rounded-xl bg-base-200 ring-1 ring-primary/30">
            <UserAvatar
              src={user.avatar}
              alt={t('friendsPage.results.avatarAlt', { name: user.username })}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-base-content">{user.username}</h3>
          <p className="flex items-center gap-1 truncate text-sm text-base-content/55">
            <AtSign aria-hidden="true" className="size-3.5 shrink-0" />
            {displayedLogin}
          </p>
          <p className="mt-1 flex items-center gap-2 text-xs text-base-content/45">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${user.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
            />
            {user.isOnline
              ? t('friendsPage.list.online')
              : t('friendsPage.list.offline')}
          </p>
        </div>
      </div>

      <div className="mt-4 flex w-full min-w-0 flex-col gap-2 sm:flex-row">
        <Link
          to={`/users/${user.id}`}
          className="btn btn-ghost btn-sm min-w-0 flex-1"
        >
          <UserRound aria-hidden="true" className="size-4 shrink-0" />
          {t('friendsPage.actions.viewProfile')}
        </Link>
        {direction === 'incoming' ? (
          <>
            <button
              type="button"
              className="btn btn-primary btn-sm flex-1"
              disabled={isProcessing}
              onClick={() => props.onAccept(request)}
            >
              {isProcessing ? (
                <span className="loading loading-spinner loading-xs" aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" className="size-4" />
              )}
              {t('friendsPage.requests.accept')}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm flex-1"
              disabled={isProcessing}
              onClick={() => props.onReject(request)}
            >
              <X aria-hidden="true" className="size-4" />
              {t('friendsPage.requests.reject')}
            </button>
          </>
        ) : (
          // <button
          //   type="button"
          //   className="btn btn-outline btn-sm w-full"
          //   disabled={isProcessing}
          //   onClick={() => props.onCancel(request)}
          // >
          //   {isProcessing ? (
          //     <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          //   ) : (
          //     <Undo2 aria-hidden="true" className="size-4" />
          //   )}
          //   {t('friendsPage.requests.cancel')}
          // </button>
          <button
            type="button"
            className="btn btn-outline btn-sm min-w-0 flex-1"
            disabled={isProcessing}
            onClick={() => props.onCancel(request)}
          >
            {isProcessing ? (
              <span className="loading loading-spinner loading-xs" aria-hidden="true" />
            ) : (
              <Undo2 aria-hidden="true" className="size-4 shrink-0" />
            )}
            <span className="truncate">
              {t('friendsPage.requests.cancel')}
            </span>
          </button>
        )}
      </div>
    </article>
  )
}

export default FriendRequestCard
