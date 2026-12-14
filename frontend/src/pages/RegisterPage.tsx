import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/LabelInput'
import { registerApi } from '../services/authApi'
import { validateNewPassword } from '../utils/passwordRules'

type ValidationMessageKey =
  | 'validation.required'
  | 'validation.username'
  | 'validation.email'
  | 'validation.password'
  | 'validation.passwordMatch'
type StatusMessageKey = 'auth.errors.userExists' | 'status.genericError'

type FieldErrors = {
  username?: ValidationMessageKey
  email?: ValidationMessageKey
  password?: ValidationMessageKey
  confirmPassword?: ValidationMessageKey
}

function validate(
  username: string,
  email: string,
  password: string,
  confirmPassword: string,
): FieldErrors {
  const errors: FieldErrors = {}
  if (!username.trim()) errors.username = 'validation.required'
  else if (username.trim().length < 3) errors.username = 'validation.username'
  if (!email.trim()) errors.email = 'validation.required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'validation.email'
  return { ...errors, ...validateNewPassword(password, confirmPassword) }
}

function Register() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // The forgot password page passes the address it did not find
  const prefilledEmail = (useLocation().state as { email?: string } | null)?.email ?? ''

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState(prefilledEmail)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<StatusMessageKey | ''>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    const nextErrors = validate(username, email, password, confirmPassword)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const result = await registerApi(username.trim(), email.trim(), password)
      if (result === 'user_exists') {
        setFormError('auth.errors.userExists')
        return
      }
      // No session yet: the account is activated from the confirmation email
      navigate('/check-email', { state: { email: email.trim() } })
    } catch {
      setFormError('status.genericError')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 id="sign-up-title" className="peer-auth-title text-center text-[28px]">
            {t('auth.register.title')}
          </h1>
          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <IntraAuthButton disabled={isSubmitting} />
            <div className="peer-divider" aria-hidden="true">
              {t('auth.login.or')}
            </div>
            <LabelInput
              label={t('auth.register.usernameLabel')}
              placeholder={t('auth.register.usernamePlaceholder')}
              name="username"
              autoComplete="username"
              value={username}
              error={errors.username ? t(errors.username) : undefined}
              disabled={isSubmitting}
              onChange={(event) => {
                setUsername(event.target.value)
                setErrors((current) => ({ ...current, username: undefined }))
              }}
            />
            <LabelInput
              label={t('auth.register.emailLabel')}
              placeholder={t('auth.register.emailPlaceholder')}
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              error={errors.email ? t(errors.email) : undefined}
              disabled={isSubmitting}
              onChange={(event) => {
                setEmail(event.target.value)
                setErrors((current) => ({ ...current, email: undefined }))
              }}
            />
            <LabelInput
              label={t('auth.register.passwordLabel')}
              placeholder={t('auth.register.passwordPlaceholder')}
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
              label={t('auth.register.confirmPasswordLabel')}
              placeholder={t('auth.register.confirmPasswordPlaceholder')}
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
              id="connect"
              type="submit"
              disabled={isSubmitting}
              className="peer-btn peer-btn-primary mt-2 w-full"
            >
              {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
              {isSubmitting ? t('status.loading') : t('auth.register.submit')}
            </button>
          </form>
          <p className="mt-6 text-center text-[15px] text-base-content/80">
            {t('auth.register.alreadyHaveAccount')}{' '}
            <Link
              to="/login"
              onClick={(event) => isSubmitting && event.preventDefault()}
              aria-disabled={isSubmitting}
              className={`peer-link-strong align-middle ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
            >
              {t('auth.register.backToLogin')}
            </Link>
          </p>
        </div>
      </AuthFormPane>
      <BrandPane variant="register" />
    </div>
  )
}

export default Register
