import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  CONVERSATION_NAME_MAX_LENGTH,
  createConversation,
  GROUP_MAX_INVITES,
  type ChatUser,
  type ConversationSummary,
} from '../../services/chatApi'
import { ApiError } from '../../services/http'
import ChatDialog from './ChatDialog'
import UserPicker from './UserPicker'

type NewConversationDialogProps = {
  open: boolean
  onClose: () => void
  onCreated: (conversation: ConversationSummary) => void
}

// One person: a direct message. Several: a group, with an optional name.
function NewConversationDialog({ open, onClose, onCreated }: NewConversationDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<ChatUser[]>([])
  const [name, setName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isGroup = selected.length > 1

  const close = () => {
    setSelected([])
    setName('')
    setError(null)
    onClose()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (selected.length === 0 || isCreating) return

    setIsCreating(true)
    setError(null)

    try {
      const conversation = await createConversation(
        selected.map((user) => user.id),
        isGroup && name.trim() ? name.trim() : undefined,
      )
      onCreated(conversation)
      close()
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) {
        navigate('/401', { replace: true })
        return
      }
      setError(
        caught instanceof ApiError && caught.status === 403
          ? t('chatPage.newDialog.blocked')
          : t('chatPage.newDialog.error'),
      )
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <ChatDialog open={open} title={t('chatPage.newDialog.title')} onClose={close}>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <p className="text-sm text-base-content/60">{t('chatPage.newDialog.description')}</p>

        <UserPicker selected={selected} onChange={setSelected} max={GROUP_MAX_INVITES} />

        {isGroup && (
          <label className="flex flex-col gap-1">
            <span className="text-sm">{t('chatPage.newDialog.groupName')}</span>
            <input
              className="input w-full"
              value={name}
              maxLength={CONVERSATION_NAME_MAX_LENGTH}
              placeholder={t('chatPage.newDialog.groupNamePlaceholder')}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="modal-action mt-2">
          <button type="button" className="btn btn-ghost" onClick={close}>
            {t('chatPage.newDialog.cancel')}
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={selected.length === 0 || isCreating}
          >
            {isCreating && (
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            )}
            {isCreating ? t('chatPage.newDialog.creating') : t('chatPage.newDialog.create')}
          </button>
        </div>
      </form>
    </ChatDialog>
  )
}

export default NewConversationDialog
