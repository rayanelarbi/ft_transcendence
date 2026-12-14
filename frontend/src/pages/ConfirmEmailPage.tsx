import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import AuthFormPane from '../components/AuthFormPane'
import BrandPane from '../components/BrandPane'
import { AuthApiError, confirmEmailChangeApi } from '../services/authApi'
import { linkToken } from '../utils/linkToken'

type State =
  | { status: 'checking' }
  | { status: 'confirmed'; email: string }
  | { status: 'invalid' | 'taken' | 'error' }

// Target of the link sent to the new address of an email change (from the settings page)
function ConfirmEmail() {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const token = linkToken(hash)
  const [state, setState] = useState<State>(token ? { status: 'checking' } : { status: 'invalid' })
  // A link works once: React's StrictMode runs effects twice in development,
  // so the request must only be sent the first time
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    confirmEmailChangeApi(token)
      .then((email) => setState({ status: 'confirmed', email }))
      .catch((error: unknown) => {
        if (error instanceof AuthApiError && error.status === 400) setState({ status: 'invalid' })
        else if (error instanceof AuthApiError && error.status === 409)
          setState({ status: 'taken' })
        else setState({ status: 'error' })
      })
  }, [token])

  return (
    <div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
      <AuthFormPane>
        <div className="peer-card p-6 sm:p-8">
          <h1 className="peer-auth-title text-center text-[28px]">
            {t('auth.confirmEmailChange.title')}
          </h1>
          <div className="mt-8 flex flex-col gap-4">
            {state.status === 'checking' && (
              <div
                role="status"
                className="flex items-center justify-center gap-3 text-base-content/70"
              >
                <span className="peer-loading" aria-hidden="true" />
                {t('auth.confirmEmailChange.checking')}
              </div>
            )}
            {state.status === 'confirmed' && (
              <>
                <div role="status" className="peer-alert peer-alert-success">
                  {t('auth.confirmEmailChange.confirmed', { email: state.email })}
                </div>
                <Link to="/settings" className="peer-btn peer-btn-primary w-full">
                  {t('auth.confirmEmailChange.toSettings')}
                </Link>
              </>
            )}
            {state.status === 'invalid' && (
              <div role="alert" className="peer-alert peer-alert-error">
                {t('auth.confirmEmailChange.invalidLink')}
              </div>
            )}
            {state.status === 'taken' && (
              <div role="alert" className="peer-alert peer-alert-error">
                {t('auth.confirmEmailChange.taken')}
              </div>
            )}
            {state.status === 'error' && (
              <div role="alert" className="peer-alert peer-alert-error">
                {t('status.genericError')}
              </div>
            )}
          </div>
          {(state.status === 'invalid' || state.status === 'taken' || state.status === 'error') && (
            <p className="mt-6 text-center text-[15px] text-base-content/80">
              <Link to="/settings" className="peer-link-strong align-middle">
                {t('auth.confirmEmailChange.toSettings')}
              </Link>
            </p>
          )}
        </div>
      </AuthFormPane>
      <BrandPane variant="register" />
    </div>
  )
}

export default ConfirmEmail
