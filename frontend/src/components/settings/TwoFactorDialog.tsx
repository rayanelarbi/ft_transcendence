import { Mail, Smartphone } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AuthApiError, type TwoFactorMethod } from '../../api/auth'
import {
  confirmTotpApi,
  disableTwoFactorApi,
  enableEmailTwoFactorApi,
  startTotpSetupApi,
  type TwoFactorStatus,
} from '../../api/twoFactor'
import ChatDialog from '../chat/ChatDialog'
import LabelInput from '../labelInput'

type TwoFactorDialogProps = {
  open: boolean
  status: TwoFactorStatus
  onClose: () => void
  // Something changed: the settings page reloads the status
  onChange: () => void
}

// What the password confirms
type PasswordAction = 'setupTotp' | 'enableEmail' | 'disableTotp' | 'disableEmail'

type View =
  | { name: 'overview' }
  | { name: 'password'; action: PasswordAction }
  | { name: 'scan'; secret: string; uri: string }

type FormError = 'wrongPassword' | 'invalidCode' | 'tooManyAttempts' | 'generic'

function errorOf(error: unknown): FormError {
  if (error instanceof AuthApiError && error.status === 403) return 'wrongPassword'
  if (error instanceof AuthApiError && error.status === 400) return 'invalidCode'
  if (error instanceof AuthApiError && error.status === 429) return 'tooManyAttempts'
  return 'generic'
}

function TwoFactorDialog({ open, status, onClose, onChange }: TwoFactorDialogProps) {
  const { t } = useTranslation()

  return (
    <ChatDialog open={open} title={t('twoFactor.settings.title')} onClose={onClose}>
      {/* Mounted only while open: every opening starts from the overview */}
      {open && <TwoFactorPanel status={status} onClose={onClose} onChange={onChange} />}
    </ChatDialog>
  )
}

function TwoFactorPanel({ status, onClose, onChange }: Omit<TwoFactorDialogProps, 'open'>) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [view, setView] = useState<View>({ name: 'overview' })
  const [formError, setFormError] = useState<FormError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const go = (next: View) => {
    setFormError(null)
    setView(next)
  }

  // Runs a request; a closed session goes back to the sign-in page
  const run = async (request: () => Promise<void>) => {
    setFormError(null)
    setIsSubmitting(true)
    try {
      await request()
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setFormError(errorOf(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const afterChange = () => {
    onChange()
    go({ name: 'overview' })
  }

  const submitPassword = (action: PasswordAction, password: string) => run(async () => {
    if (action === 'setupTotp') {
      const setup = await startTotpSetupApi(password)
      go({ name: 'scan', ...setup })
    } else if (action === 'enableEmail') {
      await enableEmailTwoFactorApi(password)
      afterChange()
    } else {
      const method: TwoFactorMethod = action === 'disableTotp' ? 'totp' : 'email'
      await disableTwoFactorApi(method, password)
      afterChange()
    }
  })

  if (view.name === 'password')
    return (
      <PasswordStep
        action={view.action}
        error={formError}
        isSubmitting={isSubmitting}
        onCancel={() => go({ name: 'overview' })}
        onSubmit={(password) => void submitPassword(view.action, password)}
        onEdit={() => formError === 'wrongPassword' && setFormError(null)}
      />
    )

  if (view.name === 'scan')
    return (
      <ScanStep
        secret={view.secret}
        uri={view.uri}
        error={formError}
        isSubmitting={isSubmitting}
        onCancel={() => go({ name: 'overview' })}
        onSubmit={(code) => void run(async () => {
          await confirmTotpApi(code)
          afterChange()
        })}
        onEdit={() => formError === 'invalidCode' && setFormError(null)}
      />
    )

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-base-content/65">{t('twoFactor.settings.description')}</p>
      <MethodCard
        icon={<Smartphone aria-hidden="true" className="size-5" />}
        title={t('twoFactor.settings.totp.title')}
        description={t('twoFactor.settings.totp.description')}
        enabled={status.totp}
        actionLabel={status.totp ? t('twoFactor.settings.disable') : t('twoFactor.settings.totp.setup')}
        onAction={() => go({ name: 'password', action: status.totp ? 'disableTotp' : 'setupTotp' })}
      />
      <MethodCard
        icon={<Mail aria-hidden="true" className="size-5" />}
        title={t('twoFactor.settings.email.title')}
        description={t('twoFactor.settings.email.description')}
        enabled={status.email}
        actionLabel={status.email ? t('twoFactor.settings.disable') : t('twoFactor.settings.enable')}
        onAction={() => go({ name: 'password', action: status.email ? 'disableEmail' : 'enableEmail' })}
      />
      <div className="modal-action">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('settingsPage.actions.done')}
        </button>
      </div>
    </div>
  )
}

type MethodCardProps = {
  icon: ReactNode
  title: string
  description: string
  enabled?: boolean
  actionLabel: string
  onAction: () => void
}

function MethodCard({ icon, title, description, enabled, actionLabel, onAction }: MethodCardProps) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 rounded-box border border-base-content/10 p-4">
      <div className="rounded-xl bg-primary/10 p-3 text-primary">{icon}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {enabled !== undefined && (
            <span className={`badge badge-sm ${enabled ? 'badge-success' : 'badge-ghost'}`}>
              {enabled ? t('twoFactor.settings.on') : t('twoFactor.settings.off')}
            </span>
          )}
        </span>
        <span className="text-sm text-base-content/65">{description}</span>
      </div>
      <button type="button" className={`btn btn-sm btn-outline shrink-0 ${enabled ? '' : 'btn-primary'}`} onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  )
}

type StepProps<T> = {
  error: FormError | null
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (value: T) => void
  onEdit: () => void
}

function PasswordStep({ action, error, isSubmitting, onCancel, onSubmit, onEdit }: StepProps<string> & { action: PasswordAction }) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [missing, setMissing] = useState(false)

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!password) {
      setMissing(true)
      return
    }
    onSubmit(password)
  }

  const danger = action === 'disableTotp' || action === 'disableEmail'
  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <p className="text-sm text-base-content/65">{t(`twoFactor.settings.confirm.${action}`)}</p>
      <LabelInput
        label={t('settingsPage.password.current')}
        placeholder={t('settingsPage.password.currentPlaceholder')}
        name="currentPassword"
        autoComplete="current-password"
        password
        value={password}
        error={missing ? t('validation.required') : undefined}
        disabled={isSubmitting}
        onChange={(event) => {
          setPassword(event.target.value)
          setMissing(false)
          onEdit()
        }}
      />
      {error && <p role="alert" className="text-sm text-error">{t(`twoFactor.settings.errors.${error}`)}</p>}
      <div className="modal-action">
        <button type="button" className="btn btn-ghost" disabled={isSubmitting} onClick={onCancel}>
          {t('settingsPage.actions.cancel')}
        </button>
        <button type="submit" className={`btn ${danger ? 'btn-error' : 'btn-primary'}`} disabled={isSubmitting}>
          {isSubmitting && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
          {t('twoFactor.settings.continue')}
        </button>
      </div>
    </form>
  )
}

function ScanStep({ secret, uri, error, isSubmitting, onCancel, onSubmit, onEdit }: StepProps<string> & { secret: string; uri: string }) {
  const { t } = useTranslation()
  const [qr, setQr] = useState<string | null>(null)
  const [code, setCode] = useState('')

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(uri, { margin: 1, width: 200, errorCorrectionLevel: 'M' })
      .then((url) => { if (!cancelled) setQr(url) })
      .catch(() => { if (!cancelled) setQr(null) })
    return () => { cancelled = true }
  }, [uri])

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (code.length === 6) onSubmit(code)
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-base-content/75">
        <li>{t('twoFactor.settings.scan.step1')}</li>
        <li>{t('twoFactor.settings.scan.step2')}</li>
        <li>{t('twoFactor.settings.scan.step3')}</li>
      </ol>
      <div className="flex flex-col items-center gap-3">
        {/* White frame: authenticator apps read dark modules on a light background */}
        <div className="rounded-box bg-white p-2">
          {qr
            ? <img src={qr} width={200} height={200} alt={t('twoFactor.settings.scan.qrAlt')} />
            : <div className="size-[200px]" aria-hidden="true" />}
        </div>
        <details className="w-full text-center text-sm">
          <summary className="cursor-pointer text-base-content/65">{t('twoFactor.settings.scan.manual')}</summary>
          <code className="mt-2 block select-all break-all rounded bg-base-300 px-3 py-2 font-mono tracking-wider">
            {secret.match(/.{1,4}/g)?.join(' ')}
          </code>
        </details>
      </div>
      <label className="flex flex-col gap-2">
        <span className="peer-label">{t('twoFactor.settings.scan.codeLabel')}</span>
        <input
          className={`peer-input text-center font-mono text-xl tracking-[0.3em] ${error === 'invalidCode' ? 'peer-input-error' : ''}`}
          name="code"
          value={code}
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          placeholder="123456"
          disabled={isSubmitting}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, ''))
            onEdit()
          }}
        />
      </label>
      {error && <p role="alert" className="text-sm text-error">{t(`twoFactor.settings.errors.${error}`)}</p>}
      <div className="modal-action">
        <button type="button" className="btn btn-ghost" disabled={isSubmitting} onClick={onCancel}>
          {t('settingsPage.actions.cancel')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={isSubmitting || code.length !== 6}>
          {isSubmitting && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
          {t('twoFactor.settings.scan.submit')}
        </button>
      </div>
    </form>
  )
}

export default TwoFactorDialog
