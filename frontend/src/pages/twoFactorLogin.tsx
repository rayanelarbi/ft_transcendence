import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import AuthFormPane from '../components/authFormPane'
import BrandPane from '../components/brandPane'
import TwoFactorStep from '../components/TwoFactorStep'
import { type TwoFactorMethod } from '../api/auth'
import { getTwoFactorChallengeApi } from '../api/twoFactor'

// Second step of a 42 sign-in: the backend redirects here, with the challenge cookie,
// when the account uses two-factor authentication
function TwoFactorLogin() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const [methods, setMethods] = useState<TwoFactorMethod[] | null>(null)
	const [failed, setFailed] = useState(false)

	useEffect(() => {
		const controller = new AbortController()
		getTwoFactorChallengeApi()
			.then((found) => { if (!controller.signal.aborted) setMethods(found) })
			.catch(() => { if (!controller.signal.aborted) setFailed(true) })
		return () => controller.abort()
	}, [])

	return (
		<div className="h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(480px,1fr)_2fr]">
			<AuthFormPane>
				<div className="peer-card p-6 sm:p-8">
					{methods ? (
						<TwoFactorStep
							methods={methods}
							onSignedIn={() => navigate('/', { replace: true })}
							onRestart={() => navigate('/login', { replace: true })}
						/>
					) : failed ? (
						<div className="flex flex-col gap-6 text-center">
							<h1 className="peer-auth-title text-[28px]">{t('twoFactor.signIn.title')}</h1>
							<div role="alert" className="peer-alert peer-alert-error"><span>{t('twoFactor.signIn.errors.expired')}</span></div>
							<Link to="/login" replace className="peer-btn peer-btn-primary w-full">{t('twoFactor.signIn.restart')}</Link>
						</div>
					) : (
						<p role="status" className="flex items-center justify-center gap-2 text-base-content/70">
							<span className="peer-loading" aria-hidden="true" />{t('status.loading')}
						</p>
					)}
				</div>
			</AuthFormPane>
			<BrandPane />
		</div>
	)
}

export default TwoFactorLogin
