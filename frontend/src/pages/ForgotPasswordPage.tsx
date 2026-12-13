import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/LabelInput'
import { forgotPasswordApi, ResetApiError, type ForgotPasswordStatus } from '../services/authApi'
import { currentLanguage } from '../i18n/config'

type ValidationMessageKey = 'validation.required' | 'validation.email'
type StatusMessageKey = 'status.genericError' | 'status.tooManyRequests'

const INTRA_PASSWORD_RESET_URL = 'https://signin.intra.42.fr/users/password/new'

// 42 addresses check (login@student.42nice.fr or login@42.fr)
const isIntraEmail = (email: string) => /@(student\.)?42[a-z0-9-]*\.[a-z.]+$/i.test(email.trim())

function IntraPasswordResetButton() {
  const { t } = useTranslation()
  return (
    <a
      href={INTRA_PASSWORD_RESET_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="peer-btn peer-btn-outline w-full"
    >
      {t('auth.forgot.intraResetButton')}
    </a>
  )
}

function ForgotPassword() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<ValidationMessageKey | ''>('')
  const [formError, setFormError] = useState<StatusMessageKey | ''>('')
  const [result, setResult] = useState<ForgotPasswordStatus | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const sent = result === 'sent'

  // check email address then send email
  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    setResult(null)

    let nextError: ValidationMessageKey | '' = ''
    if (!email.trim()) nextError = 'validation.required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextError = 'validation.email'

    setError(nextError)
    if (nextError) return

    setIsSubmitting(true)
    try {
      setResult(await forgotPasswordApi(email.trim(), currentLanguage()))
    } catch (err) {
      setFormError(
        err instanceof ResetApiError && err.reason === 'tooManyRequests'
          ? 'status.tooManyRequests'
          : 'status.genericError',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
        <AuthFormPane>
          <div className="peer-card p-6 sm:p-8">
            <h1 id="forgot-title" className="peer-auth-title text-center text-[28px]">
              {t('auth.forgot.title')}
            </h1>
            <p id="Message" className="mt-2 text-center text-[15px] text-base-content/60">
              {t('auth.forgot.description')}
            </p>
            <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              <LabelInput
                label={t('auth.forgot.emailLabel')}
                placeholder={t('auth.forgot.emailPlaceholder')}
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                error={error ? t(error) : undefined}
                disabled={isSubmitting || sent}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                  setFormError('')
                  setResult(null)
                }}
              />
              {formError && (
                <div role="alert" className="peer-alert peer-alert-error">
                  {t(formError)}
                </div>
              )}
              {/* sent = mail sent | intra = login with 42 | unknown = no account */}
              {sent && (
                <div role="status" className="peer-alert peer-alert-success">
                  {t('auth.forgot.sent')}
                </div>
              )}
              {result === 'intra' && (
                <div role="status" className="flex flex-col gap-3">
                  <p className="peer-alert border border-base-300 bg-base-200">
                    {t('auth.forgot.intraAccount')}
                  </p>
                  <IntraAuthButton />
                  <IntraPasswordResetButton />
                </div>
              )}
              {result === 'unknown' && (
                <div role="status" className="flex flex-col gap-3">
                  <p className="peer-alert border border-base-300 bg-base-200">
                    {t(
                      isIntraEmail(email)
                        ? 'auth.forgot.unknownIntraAccount'
                        : 'auth.forgot.unknownAccount',
                    )}
                  </p>
                  <Link
                    to="/register"
                    state={{ email: email.trim() }}
                    className="peer-btn peer-btn-outline w-full"
                  >
                    {t('auth.forgot.createAccount')}
                  </Link>
                  {isIntraEmail(email) && <IntraAuthButton />}
                </div>
              )}
              {!result && (
                <button
                  id="connect"
                  type="submit"
                  disabled={isSubmitting}
                  className="peer-btn peer-btn-primary mt-2 w-full"
                >
                  {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
                  {isSubmitting ? t('status.loading') : t('auth.forgot.submit')}
                </button>
              )}
            </form>
            {/* The 42 result already shows this link as a button */}
            {result !== 'intra' && (
              <p className="mt-6 text-center text-[15px] text-base-content/80">
                {t('auth.forgot.intraHint')}{' '}
                <a
                  href={INTRA_PASSWORD_RESET_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="peer-link-strong align-middle"
                >
                  {t('auth.forgot.intraHintLink')}
                </a>
              </p>
            )}
            <p
              className={`${result === 'intra' ? 'mt-6' : 'mt-3'} text-center text-[15px] text-base-content/80`}
            >
              <Link
                to="/login"
                onClick={(event) => isSubmitting && event.preventDefault()}
                aria-disabled={isSubmitting}
                className={`peer-link-strong align-middle ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
              >
                {t('auth.forgot.backToLogin')}
              </Link>
            </p>
          </div>
        </AuthFormPane>
        <BrandPane variant="forgot" />
      </div>
    </>
  )
}

export default ForgotPassword
