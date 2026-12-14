import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import LabelInput from '../components/LabelInput'
import { AuthApiError, resendVerificationApi } from '../services/authApi'

type StatusMessageKey = 'status.genericError' | 'status.tooManyRequests'

// After sign-up, or when the account is not confirmed yet: explains the confirmation
// email and sends a new one. Pages that know the address pass it in the navigation state.
function CheckEmail() {
  const { t } = useTranslation()
  const knownEmail = (useLocation().state as { email?: string } | null)?.email ?? ''
  const [email, setEmail] = useState(knownEmail)
  const [emailError, setEmailError] = useState(false)
  const [formError, setFormError] = useState<StatusMessageKey | ''>('')
  const [resent, setResent] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // resend email (or 429 rate limit)
  const handleResend = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    setResent(false)

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError(true)
      return
    }

    setIsSubmitting(true)
    try {
      await resendVerificationApi(email.trim())
      setResent(true)
    } catch (error) {
      setFormError(
        error instanceof AuthApiError && error.status === 429
          ? 'status.tooManyRequests'
          : 'status.genericError',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // UI
  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 id="check-email-title" className="peer-auth-title text-center text-[28px]">
            {t('auth.checkEmail.title')}
          </h1>
          <p className="mt-2 text-center text-[15px] text-base-content/60">
            {knownEmail
              ? t('auth.checkEmail.sentTo', { email: knownEmail })
              : t('auth.checkEmail.description')}
          </p>
          <form className="mt-8 flex flex-col gap-4" onSubmit={handleResend} noValidate>
            {!knownEmail && (
              <LabelInput
                label={t('auth.forgot.emailLabel')}
                placeholder={t('auth.forgot.emailPlaceholder')}
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                error={emailError ? t('validation.email') : undefined}
                disabled={isSubmitting}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setEmailError(false)
                }}
              />
            )}
            {formError && (
              <div role="alert" className="peer-alert peer-alert-error">
                {t(formError)}
              </div>
            )}
            {resent && (
              <div role="status" className="peer-alert peer-alert-success">
                {t('auth.checkEmail.resent')}
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="peer-btn peer-btn-outline w-full"
            >
              {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
              {isSubmitting ? t('status.loading') : t('auth.checkEmail.resend')}
            </button>
          </form>
          <p className="mt-6 text-center text-[15px] text-base-content/80">
            <Link to="/login" className="peer-link-strong align-middle">
              {t('auth.forgot.backToLogin')}
            </Link>
          </p>
        </div>
      </AuthFormPane>
      <BrandPane variant="register" />
    </div>
  )
}

export default CheckEmail
