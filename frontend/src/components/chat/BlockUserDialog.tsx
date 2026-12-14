import { Ban } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatUser } from '../../services/chatApi'
import ChatDialog from './ChatDialog'
import { useChat } from './chatContext'

type BlockUserDialogProps = {
  open: boolean
  user: ChatUser
  onClose: () => void
}

// Asks before blocking: the blocked user's messages disappear from every conversation
function BlockUserDialog({ open, user, onClose }: BlockUserDialogProps) {
  const { t } = useTranslation()
  const { block } = useChat()
  const [isBlocking, setIsBlocking] = useState(false)
  const [error, setError] = useState(false)

  // The dialog stays mounted: an old error must not show when it opens again
  const close = () => {
    setError(false)
    onClose()
  }

  const confirm = async () => {
    setIsBlocking(true)
    setError(false)
    try {
      await block(user)
      close()
    } catch {
      setError(true)
    } finally {
      setIsBlocking(false)
    }
  }

  return (
    <ChatDialog
      open={open}
      title={t('chatPage.block.title', { name: user.username })}
      onClose={close}
    >
      <p className="text-base-content/75">{t('chatPage.block.description')}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-error">
          {t('chatPage.block.error')}
        </p>
      )}
      <div className="modal-action">
        <button type="button" className="btn btn-ghost" onClick={close}>
          {t('chatPage.newDialog.cancel')}
        </button>
        <button
          type="button"
          className="btn btn-error"
          disabled={isBlocking}
          onClick={() => void confirm()}
        >
          {isBlocking ? (
            <span className="loading loading-spinner loading-sm" aria-hidden="true" />
          ) : (
            <Ban aria-hidden="true" className="size-4" />
          )}
          {t('chatPage.block.confirm')}
        </button>
      </div>
    </ChatDialog>
  )
}

export default BlockUserDialog
