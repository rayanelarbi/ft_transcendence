import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyDefaultLogo, peerlyIcon } from '../assets/index.ts'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/labelInput'
import LanguageSwitcher from '../components/LanguageSwitcher'

function Login() {
  const { t } = useTranslation()

	return <>
		<div className="relative flex h-dvh flex-col overflow-hidden lg:flex-row">
			<div className="absolute right-4 top-4 z-20">
				<LanguageSwitcher />
			</div>
			<div id="bgLeft" className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto overscroll-contain bg-base-100 px-4 py-8 sm:px-8 lg:w-1/2 lg:px-12 lg:py-8">
				<div id="loginCard" className="card my-auto flex w-full max-w-xl shrink-0 flex-col rounded-lg bg-base-200 text-base-content shadow-xl">
					<div className="card-body items-center p-6 sm:p-8">
						<img id="logo"
							src={peerlyIcon}
							alt={t('brand.iconAlt')}
							className="h-20 w-20 object-contain sm:h-24 sm:w-24" />
						<h1 className='text-center text-4xl sm:text-5xl' id="sign-in-title">{t('auth.login.title')}</h1>
						<p id="Message" className="text-base-content/60">{t('auth.login.welcome')}</p>
					</div>
					<form className="flex flex-col gap-y-4 px-6 pb-6 sm:px-10 sm:pb-10">
						<LabelInput
							label={t('auth.login.emailLabel')}
							placeholder={t('auth.login.emailPlaceholder')}
							type="email"
							name="email"
							autoComplete="email"
							value=""
						/>
						<LabelInput
							label={t('auth.login.passwordLabel')}
							placeholder={t('auth.login.passwordPlaceholder')}
							name="password"
							autoComplete="current-password"
							password
							value=""
						/>
						<button id="connect" type="submit" className="btn btn-primary">{t('auth.login.submit')}</button>
						<IntraAuthButton />
					</form>
					<div className="flex flex-col items-center gap-2 pb-8 text-center">
						<Link to="/forgot-password" className="link link-hover link-primary">{t('auth.login.forgotPassword')}</Link>
						<div>
							<span>{t('auth.login.newToPeerly')} </span>
							<Link to="/register" className="link link-primary">{t('auth.login.register')}</Link>
						</div>
					</div>
				</div>
			</div>
			<div id="bgRight" className="hidden min-h-0 w-full flex-1 flex-col justify-center overflow-hidden bg-base-200 px-12 py-8 lg:flex lg:w-1/2">
				<div className="min-h-0 flex-1">
					<img id="pear" src={peerlyDefaultLogo} alt={t('brand.illustrationAlt')} className="h-full w-full object-contain" />
				</div>

				<h2 className="text-4xl xl:text-6xl" id="slogan1">{t('auth.login.sloganLine1')}</h2>
				<h2 className="text-4xl xl:text-6xl" id="slogan2">{t('auth.login.sloganLine2')}</h2>
				<h2 className="text-4xl xl:text-6xl" id="slogan3">
					<Trans
						i18nKey="auth.login.sloganLine3"
						components={{ accent: <span className="text-primary" /> }}
					/>
				</h2>
				<p id="Description">{t('auth.login.description')}</p>
			</div>
		</div>
	</>
}

export default Login
