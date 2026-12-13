import { useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/LabelInput'
import { AuthApiError, loginApi } from '../services/authApi'

type ValidationMessageKey = 'validation.required' | 'validation.email'
type StatusMessageKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.emailNotVerified'
  | 'auth.errors.intraFailed'
  | 'status.genericError'
  | 'status.tooManyRequests'

type FieldErrors = {
  email?: ValidationMessageKey
  password?: ValidationMessageKey
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!email.trim()) errors.email = 'validation.required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'validation.email'
  if (!password) errors.password = 'validation.required'
  return errors
}

function Login() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // Set by the backend when the 42 OAuth callback fails
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<StatusMessageKey | ''>(
    searchParams.get('error') === 'intra' ? 'auth.errors.intraFailed' : '',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')

    const nextErrors = validate(email, password)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const result = await loginApi(email.trim(), password)
      if (result.status === 'signed_in') navigate('/', { replace: true })
      else if (result.status === 'invalid_credentials')
        setFormError('auth.errors.invalidCredentials')
      else setFormError('auth.errors.emailNotVerified')
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 429)
        setFormError('status.tooManyRequests')
      else setFormError('status.genericError')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 id="sign-in-title" className="peer-auth-title text-center text-[28px]">
            {t('auth.login.title')}
          </h1>
          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <IntraAuthButton disabled={isSubmitting} />
            <div className="peer-divider" aria-hidden="true">
              {t('auth.login.or')}
            </div>
            <LabelInput
              label={t('auth.login.emailLabel')}
              placeholder={t('auth.login.emailPlaceholder')}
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
              label={t('auth.login.passwordLabel')}
              placeholder={t('auth.login.passwordPlaceholder')}
              name="password"
              autoComplete="current-password"
              password
              value={password}
              error={errors.password ? t(errors.password) : undefined}
              disabled={isSubmitting}
              labelAction={
                <Link
                  to="/forgot-password"
                  onClick={(event) => isSubmitting && event.preventDefault()}
                  aria-disabled={isSubmitting}
                  className={`peer-link ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
                >
                  {t('auth.login.forgotPassword')}
                </Link>
              }
              onChange={(event) => {
                setPassword(event.target.value)
                setErrors((current) => ({ ...current, password: undefined }))
              }}
            />
            {formError && (
              <div role="alert" className="peer-alert peer-alert-error">
                <span>
                  {t(formError)}
                  {formError === 'auth.errors.emailNotVerified' && (
                    <>
                      {' '}
                      <Link
                        to="/check-email"
                        state={{ email: email.trim() }}
                        className="peer-link-strong"
                      >
                        {t('auth.checkEmail.resend')}
                      </Link>
                    </>
                  )}
                </span>
              </div>
            )}
            <button
              id="connect"
              type="submit"
              disabled={isSubmitting}
              className="peer-btn peer-btn-primary mt-2 w-full"
            >
              {isSubmitting && <span className="peer-loading" aria-hidden="true" />}
              {isSubmitting ? t('status.loading') : t('auth.login.submit')}
            </button>
          </form>
          <p className="mt-6 text-center text-[15px] text-base-content/80">
            {t('auth.login.newToPeerly')}{' '}
            <Link
              to="/register"
              onClick={(event) => isSubmitting && event.preventDefault()}
              aria-disabled={isSubmitting}
              className={`peer-link-strong align-middle ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
            >
              {t('auth.login.register')}
            </Link>
          </p>
        </div>
      </AuthFormPane>
      <BrandPane />
    </div>
  )
}

export default Login
