import { TriangleAlert } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AuthApiError, deleteAccountApi } from '../../services/authApi'
import ChatDialog from '../chat/ChatDialog'
import LabelInput from '../LabelInput'

type DeleteAccountDialogProps = {
  open: boolean
  username: string
  onClose: () => void
}

type FormError = 'wrongPassword' | 'tooManyAttempts' | 'generic'

function DeleteAccountDialog({ open, username, onClose }: DeleteAccountDialogProps) {
  const { t } = useTranslation()

  return (
    <ChatDialog open={open} title={t('settingsPage.deleteAccount.title')} onClose={onClose}>
      {/* Mounted only while open: every opening starts from an empty form */}
      <DeleteAccountForm username={username} onClose={onClose} />
    </ChatDialog>
  )
}

function DeleteAccountForm({ username, onClose }: { username: string; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [confirmation, setConfirmation] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [formError, setFormError] = useState<FormError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Typing the username makes the deletion a deliberate act
  const canSubmit = confirmation.trim() === username && currentPassword.length > 0

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit) return
    setFormError(null)
    setIsSubmitting(true)
    try {
      await deleteAccountApi(currentPassword)
      navigate('/login', { replace: true })
    } catch (error: unknown) {
      setIsSubmitting(false)
      if (error instanceof AuthApiError && error.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      if (error instanceof AuthApiError && error.status === 403) setFormError('wrongPassword')
      else if (error instanceof AuthApiError && error.status === 429)
        setFormError('tooManyAttempts')
      else setFormError('generic')
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <div role="alert" className="alert alert-error items-start">
        <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
        <span className="text-sm">{t('settingsPage.deleteAccount.warning')}</span>
      </div>
      <LabelInput
        label={t('settingsPage.deleteAccount.confirmLabel', { username })}
        placeholder={username}
        name="confirmUsername"
        autoComplete="off"
        value={confirmation}
        disabled={isSubmitting}
        onChange={(event) => setConfirmation(event.target.value)}
      />
      <LabelInput
        label={t('settingsPage.password.current')}
        placeholder={t('settingsPage.password.currentPlaceholder')}
        name="currentPassword"
        autoComplete="current-password"
        password
        value={currentPassword}
        disabled={isSubmitting}
        onChange={(event) => {
          setCurrentPassword(event.target.value)
          if (formError === 'wrongPassword') setFormError(null)
        }}
      />

      {formError && (
        <p role="alert" className="text-sm text-error">
          {t(`settingsPage.deleteAccount.errors.${formError}`)}
        </p>
      )}

      <div className="modal-action flex-wrap [&_.btn]:h-auto [&_.btn]:min-h-10 [&_.btn]:max-w-full [&_.btn]:py-2 [&_.btn]:whitespace-normal">
        <button type="button" className="btn btn-ghost" disabled={isSubmitting} onClick={onClose}>
          {t('settingsPage.actions.cancel')}
        </button>
        <button type="submit" className="btn btn-error" disabled={isSubmitting || !canSubmit}>
          {isSubmitting && (
            <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          )}
          {t('settingsPage.deleteAccount.submit')}
        </button>
      </div>
    </form>
  )
}

export default DeleteAccountDialog
