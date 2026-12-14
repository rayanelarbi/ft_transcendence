import { CircleCheck } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AuthApiError, changePasswordApi } from '../../services/authApi'
import { validateNewPassword, type NewPasswordErrors } from '../../utils/passwordRules'
import ChatDialog from '../chat/ChatDialog'
import LabelInput from '../LabelInput'

type ChangePasswordDialogProps = {
  open: boolean
  onClose: () => void
}

type FormError = 'wrongPassword' | 'tooManyAttempts' | 'generic'

function ChangePasswordDialog({ open, onClose }: ChangePasswordDialogProps) {
  const { t } = useTranslation()

  return (
    <ChatDialog open={open} title={t('settingsPage.password.title')} onClose={onClose}>
      {/* Mounted only while open: every opening starts from an empty form */}
      <ChangePasswordForm onClose={onClose} />
    </ChatDialog>
  )
}

function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [currentPasswordError, setCurrentPasswordError] = useState<string | undefined>()
  const [errors, setErrors] = useState<NewPasswordErrors>({})
  const [formError, setFormError] = useState<FormError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const nextErrors = validateNewPassword(newPassword, confirmPassword)
    const nextCurrentError = currentPassword ? undefined : t('validation.required')
    setErrors(nextErrors)
    setCurrentPasswordError(nextCurrentError)
    if (nextCurrentError || Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      await changePasswordApi(currentPassword, newPassword)
      setIsDone(true)
    } catch (error: unknown) {
      if (error instanceof AuthApiError && error.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      if (error instanceof AuthApiError && error.status === 403) setFormError('wrongPassword')
      else if (error instanceof AuthApiError && error.status === 429)
        setFormError('tooManyAttempts')
      else setFormError('generic')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isDone) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <CircleCheck aria-hidden="true" className="size-10 text-primary" />
        <p role="status" className="font-semibold">
          {t('settingsPage.password.success')}
        </p>
        <p className="text-sm text-base-content/65">{t('settingsPage.password.successDetails')}</p>
        <div className="modal-action w-full">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {t('settingsPage.actions.done')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <p className="text-sm text-base-content/65">{t('settingsPage.password.description')}</p>
      <LabelInput
        label={t('settingsPage.password.current')}
        placeholder={t('settingsPage.password.currentPlaceholder')}
        name="currentPassword"
        autoComplete="current-password"
        password
        value={currentPassword}
        error={currentPasswordError}
        disabled={isSubmitting}
        onChange={(event) => {
          setCurrentPassword(event.target.value)
          setCurrentPasswordError(undefined)
          if (formError === 'wrongPassword') setFormError(null)
        }}
      />
      <LabelInput
        label={t('settingsPage.password.new')}
        placeholder={t('auth.reset.passwordPlaceholder')}
        name="newPassword"
        autoComplete="new-password"
        password
        value={newPassword}
        error={errors.password ? t(errors.password) : undefined}
        disabled={isSubmitting}
        onChange={(event) => {
          setNewPassword(event.target.value)
          setErrors((current) => ({ ...current, password: undefined, confirmPassword: undefined }))
        }}
      />
      <LabelInput
        label={t('settingsPage.password.confirm')}
        placeholder={t('auth.reset.confirmPasswordPlaceholder')}
        name="confirmPassword"
        autoComplete="new-password"
        password
        value={confirmPassword}
        error={errors.confirmPassword ? t(errors.confirmPassword) : undefined}
        disabled={isSubmitting}
        onChange={(event) => {
          setConfirmPassword(event.target.value)
          setErrors((current) => ({ ...current, confirmPassword: undefined }))
        }}
      />

      {formError && (
        <p role="alert" className="text-sm text-error">
          {t(`settingsPage.password.errors.${formError}`)}
        </p>
      )}

      <div className="modal-action flex-wrap [&_.btn]:h-auto [&_.btn]:min-h-10 [&_.btn]:max-w-full [&_.btn]:py-2 [&_.btn]:whitespace-normal">
        <button type="button" className="btn btn-ghost" disabled={isSubmitting} onClick={onClose}>
          {t('settingsPage.actions.cancel')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting && (
            <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          )}
          {t('settingsPage.password.submit')}
        </button>
      </div>
    </form>
  )
}

export default ChangePasswordDialog
