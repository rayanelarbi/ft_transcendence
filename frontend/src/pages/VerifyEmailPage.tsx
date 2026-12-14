import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import { AuthApiError, verifyEmailApi } from '../services/authApi'
import { linkToken } from '../utils/linkToken'

type State = 'checking' | 'confirmed' | 'invalid' | 'error'

// Target of the link in the confirmation email: confirms the address and signs the user in
function VerifyEmail() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const token = linkToken(hash)
  const [state, setState] = useState<State>(token ? 'checking' : 'invalid')
  // A link works once: React's StrictMode runs effects twice in development,
  // so the request must only be sent the first time
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    verifyEmailApi(token)
      .then(() => {
        setState('confirmed')
        setTimeout(() => navigate('/', { replace: true }), 1500)
      })
      .catch((error: unknown) => {
        setState(error instanceof AuthApiError && error.status === 400 ? 'invalid' : 'error')
      })
  }, [token, navigate])

  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 id="verify-email-title" className="peer-auth-title text-center text-[28px]">
            {t('auth.verifyEmail.title')}
          </h1>
          <div className="mt-8 flex flex-col gap-4">
            {state === 'checking' && (
              <div
                role="status"
                className="flex items-center justify-center gap-3 text-base-content/70"
              >
                <span className="peer-loading" aria-hidden="true" />
                {t('auth.verifyEmail.checking')}
              </div>
            )}
            {state === 'confirmed' && (
              <div role="status" className="peer-alert peer-alert-success">
                {t('auth.verifyEmail.confirmed')}
              </div>
            )}
            {state === 'invalid' && (
              <>
                <div role="alert" className="peer-alert peer-alert-error">
                  {t('auth.verifyEmail.invalidLink')}
                </div>
                <Link to="/check-email" className="peer-btn peer-btn-primary w-full">
                  {t('auth.verifyEmail.newLink')}
                </Link>
              </>
            )}
            {state === 'error' && (
              <div role="alert" className="peer-alert peer-alert-error">
                {t('status.genericError')}
              </div>
            )}
          </div>
          {state !== 'checking' && state !== 'confirmed' && (
            <p className="mt-6 text-center text-[15px] text-base-content/80">
              <Link to="/login" className="peer-link-strong align-middle">
                {t('auth.forgot.backToLogin')}
              </Link>
            </p>
          )}
        </div>
      </AuthFormPane>
      <BrandPane variant="register" />
    </div>
  )
}

export default VerifyEmail
