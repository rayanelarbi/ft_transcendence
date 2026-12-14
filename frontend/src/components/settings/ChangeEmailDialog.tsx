import { MailCheck } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AuthApiError, changeEmailApi } from '../../services/authApi'
import ChatDialog from '../chat/ChatDialog'
import LabelInput from '../LabelInput'

type ChangeEmailDialogProps = {
  open: boolean
  currentEmail: string
  onClose: () => void
}

type FormError = 'sameEmail' | 'wrongPassword' | 'taken' | 'tooManyRequests' | 'generic'

function ChangeEmailDialog({ open, currentEmail, onClose }: ChangeEmailDialogProps) {
  const { t } = useTranslation()

  return (
    <ChatDialog open={open} title={t('settingsPage.email.title')} onClose={onClose}>
      {/* Mounted only while open: every opening starts from an empty form */}
      <ChangeEmailForm currentEmail={currentEmail} onClose={onClose} />
    </ChatDialog>
  )
}

function ChangeEmailForm({ currentEmail, onClose }: { currentEmail: string; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [newEmail, setNewEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [passwordError, setPasswordError] = useState<string | undefined>()
  const [formError, setFormError] = useState<FormError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const email = newEmail.trim()
    const nextEmailError = !email
      ? t('validation.required')
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ? t('validation.email')
        : undefined
    const nextPasswordError = currentPassword ? undefined : t('validation.required')
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    if (nextEmailError || nextPasswordError) return
    if (email === currentEmail) {
      setFormError('sameEmail')
      return
    }

    setIsSubmitting(true)
    try {
      await changeEmailApi(email, currentPassword)
      setSentTo(email)
    } catch (error: unknown) {
      const status = error instanceof AuthApiError ? error.status : 0
      if (status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setFormError(
        status === 400
          ? 'sameEmail'
          : status === 403
            ? 'wrongPassword'
            : status === 409
              ? 'taken'
              : status === 429
                ? 'tooManyRequests'
                : 'generic',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (sentTo) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <MailCheck aria-hidden="true" className="size-10 text-primary" />
        <p role="status" className="font-semibold">
          {t('settingsPage.email.sent', { email: sentTo })}
        </p>
        <p className="text-sm text-base-content/65">{t('settingsPage.email.sentDetails')}</p>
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
      <p className="text-sm text-base-content/65">
        {t('settingsPage.email.description', { email: currentEmail })}
      </p>
      <LabelInput
        label={t('settingsPage.email.new')}
        placeholder={t('auth.register.emailPlaceholder')}
        type="email"
        name="email"
        autoComplete="email"
        value={newEmail}
        error={emailError}
        disabled={isSubmitting}
        onChange={(event) => {
          setNewEmail(event.target.value)
          setEmailError(undefined)
          if (formError === 'sameEmail' || formError === 'taken') setFormError(null)
        }}
      />
      <LabelInput
        label={t('settingsPage.password.current')}
        placeholder={t('settingsPage.password.currentPlaceholder')}
        name="currentPassword"
        autoComplete="current-password"
        password
        value={currentPassword}
        error={passwordError}
        disabled={isSubmitting}
        onChange={(event) => {
          setCurrentPassword(event.target.value)
          setPasswordError(undefined)
          if (formError === 'wrongPassword') setFormError(null)
        }}
      />

      {formError && (
        <p role="alert" className="text-sm text-error">
          {t(`settingsPage.email.errors.${formError}`)}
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
          {t('settingsPage.email.submit')}
        </button>
      </div>
    </form>
  )
}

export default ChangeEmailDialog
