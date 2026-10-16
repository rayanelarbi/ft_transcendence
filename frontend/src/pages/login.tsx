import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyDefaultLogo, peerlyIcon } from '../assets/index.ts'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/labelInput'
import LanguageSwitcher from '../components/LanguageSwitcher'

function Login() {
  const { t } = useTranslation()

	return <>
		<div className="relative flex max-h-screen">
			<div className="absolute right-4 top-4 z-10">
				<LanguageSwitcher />
			</div>
			<div id="bgLeft" className="w-1/2 min-h-screen bg-base-100 flex flex-col items-center justify-center">
				<div id="loginCard" className="card w-3/4 flex flex-col rounded-lg bg-base-200 text-base-content">
					<div className="card-body p-2  flex flex-col items-center">
						<img id="logo"
							src={peerlyIcon}
							alt={t('brand.iconAlt')}
							className="w-30 h-30 ">
							</img>
						<h1 className='text-6xl' id="sign-in-title">{t('auth.login.title')}</h1>
						<p id="Message" className="text-base-content/60">{t('auth.login.welcome')}</p>
					</div>
					<form className="flex flex-col gap-y-4 p-10">
						<div className="flex flex-col">
							<label htmlFor="mail">{t('auth.login.emailLabel')}</label>
							<input
								id="mail"
								type="email"
								placeholder={t('auth.login.emailPlaceholder')}
								className="rounded-md bg-base-300 p-2"
							/>
						</div>
						<LabelInput
							label={t('auth.login.passwordLabel')}
							placeholder={t('auth.login.passwordPlaceholder')}
							password
							value=""
						/>
						<button id="connect" className="btn btn-primary">{t('auth.login.submit')}</button>
						<IntraAuthButton />
					</form>
					<div className="flex flex-col items-center pb-8">
						<a id="forgotten">{t('auth.login.forgotPassword')}</a>
						<a id="register">{t('auth.login.newToPeerly')}</a>
						<Link to="/register" className='text-primary'>{t('auth.login.register')}</Link>
					</div>
				</div>
			</div>
			<div id="bgRight" className="w-1/2 min-h-screen bg-base-200">
				<div className='h-2/3 flex items-center justify-center'>
					<img id="pear" src={peerlyDefaultLogo} alt={t('brand.illustrationAlt')} className='max-w-full max-h-full ' />
				</div>

				<h2 className="text-6xl" id="slogan1">{t('auth.login.sloganLine1')}</h2>
				<h2 className="text-6xl" id="slogan2">{t('auth.login.sloganLine2')}</h2>
				<h2 className="text-6xl" id="slogan3">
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
