import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import UserAvatar from '../UserAvatar'
import ChatDialog from './ChatDialog'
import { useChat } from './chatContext'

type BlockedUsersDialogProps = {
  open: boolean
  onClose: () => void
}

function BlockedUsersDialog({ open, onClose }: BlockedUsersDialogProps) {
  const { t, i18n } = useTranslation()
  const { blockedUsers, unblock } = useChat()
  const [unblockingId, setUnblockingId] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const dateFormat = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? 'en', { dateStyle: 'medium' })

  const handleUnblock = async (userId: number) => {
    setUnblockingId(userId)
    setError(false)
    try {
      await unblock(userId)
    } catch {
      setError(true)
    } finally {
      setUnblockingId(null)
    }
  }

  return (
    <ChatDialog open={open} title={t('chatPage.blocked.title')} onClose={onClose}>
      <p className="mb-4 text-sm text-base-content/65">{t('chatPage.blocked.description')}</p>

      {blockedUsers === null ? (
        <div className="flex justify-center p-4">
          <span className="loading loading-spinner text-primary" aria-hidden="true" />
        </div>
      ) : blockedUsers.length === 0 ? (
        <p className="py-4 text-center text-base-content/60">{t('chatPage.blocked.empty')}</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {blockedUsers.map(({ user, blockedAt }) => (
            <li key={user.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
              <UserAvatar
                src={user.avatar}
                alt=""
                className="size-9 rounded-xl bg-base-300 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate">{user.username}</p>
                <p className="text-xs text-base-content/50">
                  {t('chatPage.blocked.since', { date: dateFormat.format(new Date(blockedAt)) })}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={unblockingId !== null}
                aria-label={t('chatPage.block.unblockAria', { name: user.username })}
                onClick={() => void handleUnblock(user.id)}
              >
                {unblockingId === user.id && (
                  <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                )}
                {t('chatPage.block.unblock')}
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-error">
          {t('chatPage.block.error')}
        </p>
      )}

      <div className="modal-action">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {t('chatPage.details.close')}
        </button>
      </div>
    </ChatDialog>
  )
}

export default BlockedUsersDialog
