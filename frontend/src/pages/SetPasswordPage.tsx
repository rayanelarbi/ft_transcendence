import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import LabelInput from '../components/LabelInput'
import { AuthApiError, logoutApi, setPasswordApi } from '../services/authApi'
import { validateNewPassword, type NewPasswordErrors } from '../utils/passwordRules'

// Shown after a 42 login to an account without a password, before any other page:
// the password lets the user sign in with email and password when the 42 API is down
function SetPassword() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<NewPasswordErrors>({})
  const [formError, setFormError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(false)

    const nextErrors = validateNewPassword(password, confirmPassword)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      await setPasswordApi(password)
      navigate('/', { replace: true })
    } catch (error) {
      // 409: a password was set meanwhile (another tab): nothing left to do here
      if (error instanceof AuthApiError && error.status === 409) navigate('/', { replace: true })
      else if (error instanceof AuthApiError && error.status === 401)
        navigate('/login', { replace: true })
      else setFormError(true)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await logoutApi()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 id="set-password-title" className="peer-auth-title text-center text-[28px]">
            {t('auth.setPassword.title')}
          </h1>
          <p className="mt-2 text-center text-[15px] text-base-content/60">
            {t('auth.setPassword.description')}
          </p>
          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <LabelInput
              label={t('auth.setPassword.passwordLabel')}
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
              label={t('auth.setPassword.confirmPasswordLabel')}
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
                {t('status.genericError')}
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="peer-btn peer-btn-primary mt-2 w-full"
            >
              {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
              {isSubmitting ? t('status.loading') : t('auth.setPassword.submit')}
            </button>
          </form>
          <p className="mt-6 text-center text-[15px] text-base-content/80">
            {t('auth.setPassword.notYou')}{' '}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSubmitting}
              className="peer-link-strong align-middle"
            >
              {t('home.navigation.logout')}
            </button>
          </p>
        </div>
      </AuthFormPane>
      <BrandPane variant="forgot" />
    </div>
  )
}

export default SetPassword
