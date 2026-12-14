import { Ban, UserCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { listBlocks, unblockUser, type BlockedUser } from '../../services/blockApi'
import { ApiError, isAbortError } from '../../services/http'
import UserAvatar from '../UserAvatar'

type LoadState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; blocks: BlockedUser[] }

// The users I blocked, with a button to unblock each of them.
// Unblocking also updates an open chat page: the backend pushes the change over the socket.
function BlockedUsersList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [unblockingId, setUnblockingId] = useState<number | null>(null)
  const [unblockError, setUnblockError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    listBlocks(controller.signal)
      .then((blocks) => setState({ status: 'ready', blocks }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        if (error instanceof ApiError && error.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setState({ status: 'error' })
      })

    return () => controller.abort()
  }, [navigate, reloadKey])

  const removeFromList = (userId: number) => {
    setState((current) =>
      current.status === 'ready'
        ? { status: 'ready', blocks: current.blocks.filter((block) => block.user.id !== userId) }
        : current,
    )
  }

  const handleUnblock = async (userId: number) => {
    setUnblockingId(userId)
    setUnblockError(null)
    try {
      await unblockUser(userId)
      removeFromList(userId)
    } catch (error: unknown) {
      // 404: already unblocked (from the chat, in another tab...)
      if (error instanceof ApiError && error.status === 404) {
        removeFromList(userId)
      } else if (error instanceof ApiError && error.status === 401) {
        navigate('/login', { replace: true })
      } else {
        setUnblockError(t('settingsPage.blocked.unblockError'))
      }
    } finally {
      setUnblockingId(null)
    }
  }

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(i18n.language, { dateStyle: 'medium' })

  return (
    <div className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-primary/10 p-3 text-primary">
          <Ban aria-hidden="true" className="size-5" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm text-base-content/55">{t('settingsPage.blocked.label')}</span>
          <span className="font-semibold">
            {state.status === 'ready'
              ? t('settingsPage.blocked.count', { count: state.blocks.length })
              : ' '}
          </span>
        </div>
      </div>

      {state.status === 'loading' && (
        <div role="status" className="flex justify-center py-2">
          <span className="loading loading-spinner loading-md text-primary" />
          <span className="sr-only">{t('settingsPage.blocked.loading')}</span>
        </div>
      )}

      {state.status === 'error' && (
        <div role="alert" className="alert alert-error flex-wrap">
          <span>{t('settingsPage.blocked.loadError')}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setState({ status: 'loading' })
              setReloadKey((key) => key + 1)
            }}
          >
            {t('settingsPage.error.retry')}
          </button>
        </div>
      )}

      {state.status === 'ready' && state.blocks.length === 0 && (
        <p className="text-sm text-base-content/55">{t('settingsPage.blocked.empty')}</p>
      )}

      {state.status === 'ready' && state.blocks.length > 0 && (
        <ul className="flex flex-col gap-2">
          {state.blocks.map(({ user, blockedAt }) => (
            <li
              key={user.id}
              className="flex items-center gap-3 rounded-2xl border border-base-content/10 bg-base-300 p-3"
            >
              <Link to={`/users/${user.id}`} className="shrink-0">
                <UserAvatar
                  src={user.avatar}
                  alt={t('publicProfilePage.avatarAlt', { name: user.username })}
                  className="size-10 rounded-xl bg-base-100 object-cover"
                />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link to={`/users/${user.id}`} className="link-hover truncate font-semibold">
                  {user.username}
                </Link>
                <span className="text-xs text-base-content/55">
                  {t('settingsPage.blocked.since', { date: formatDate(blockedAt) })}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={unblockingId !== null}
                aria-label={t('settingsPage.blocked.unblockAria', { name: user.username })}
                onClick={() => void handleUnblock(user.id)}
              >
                {unblockingId === user.id ? (
                  <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                ) : (
                  <UserCheck aria-hidden="true" className="size-4" />
                )}
                {t('settingsPage.blocked.unblock')}
              </button>
            </li>
          ))}
        </ul>
      )}

      {unblockError && (
        <p role="alert" className="text-sm text-error">
          {unblockError}
        </p>
      )}
    </div>
  )
}

export default BlockedUsersList
