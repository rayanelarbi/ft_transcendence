import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import LabelInput from '../components/LabelInput'
import { resetPasswordApi, ResetApiError } from '../services/authApi'
import { validateNewPassword, type NewPasswordErrors } from '../utils/passwordRules'
import { linkToken } from '../utils/linkToken'

type StatusMessageKey = 'status.genericError' | 'status.tooManyRequests'

function ResetPassword() {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const token = linkToken(hash)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<NewPasswordErrors>({})
  const [formError, setFormError] = useState<StatusMessageKey | ''>('')
  // A missing token or an expired one are invalid
  const [invalidLink, setInvalidLink] = useState(!token)
  const [done, setDone] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    const nextErrors = validateNewPassword(password, confirmPassword)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      await resetPasswordApi(token, password)
      setDone(true)
    } catch (err) {
      const reason = err instanceof ResetApiError ? err.reason : 'generic'
      if (reason === 'invalidToken') setInvalidLink(true)
      else
        setFormError(
          reason === 'tooManyRequests' ? 'status.tooManyRequests' : 'status.genericError',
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
            <h1 id="reset-title" className="peer-auth-title text-center text-[28px]">
              {t('auth.reset.title')}
            </h1>
            {done ? (
              <div className="mt-8 flex flex-col gap-4">
                <div role="status" className="peer-alert peer-alert-success">
                  {t('auth.reset.success')}
                </div>
                <Link to="/login" className="peer-btn peer-btn-primary w-full">
                  {t('auth.reset.signIn')}
                </Link>
              </div>
            ) : invalidLink ? (
              <div className="mt-8 flex flex-col gap-4">
                <div role="alert" className="peer-alert peer-alert-error">
                  {t('auth.reset.invalidLink')}
                </div>
                <Link to="/forgot-password" className="peer-btn peer-btn-primary w-full">
                  {t('auth.reset.newLink')}
                </Link>
              </div>
            ) : (
              <>
                <p className="mt-2 text-center text-[15px] text-base-content/60">
                  {t('auth.reset.description')}
                </p>
                <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                  <LabelInput
                    label={t('auth.reset.passwordLabel')}
                    placeholder={t('auth.reset.passwordPlaceholder')}
                    name="password"
                    autoComplete="new-password"
                    password
                    value={password}
                    error={errors.password ? t(errors.password) : undefined}
                    disabled={isSubmitting}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      setErrors((current) => ({
                        ...current,
                        password: undefined,
                        confirmPassword: undefined,
                      }))
                    }}
                  />
                  <LabelInput
                    label={t('auth.reset.confirmPasswordLabel')}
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
                    <div role="alert" className="peer-alert peer-alert-error">
                      {t(formError)}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="peer-btn peer-btn-primary mt-2 w-full"
                  >
                    {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
                    {isSubmitting ? t('status.loading') : t('auth.reset.submit')}
                  </button>
                </form>
              </>
            )}
            {!done && (
              <p className="mt-6 text-center text-[15px] text-base-content/80">
                <Link
                  to="/login"
                  onClick={(event) => isSubmitting && event.preventDefault()}
                  aria-disabled={isSubmitting}
                  className={`peer-link-strong align-middle ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
                >
                  {t('auth.forgot.backToLogin')}
                </Link>
              </p>
            )}
          </div>
        </AuthFormPane>
        <BrandPane variant="forgot" />
      </div>
    </>
  )
}

export default ResetPassword
