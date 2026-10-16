import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyRegisterMascot, peerlyIcon } from '../assets/index.ts'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/labelInput.tsx'
import LanguageSwitcher from '../components/LanguageSwitcher'

function Register() {
	const { t } = useTranslation()

	return <>
		<div className="relative flex max-h-screen">
			<div className="absolute right-4 top-4 z-10">
				<LanguageSwitcher />
			</div>

			<div id="bgLeft" className="card w-1/2 min-h-screen bg-base-200">
				<div className='h-2/3 flex items-center justify-center'>
					<img id="pear" src={peerlyRegisterMascot} alt={t('brand.illustrationAlt')} className='max-w-full max-h-full ' />
				</div>
				<div className='h-1/3 flex flex-col justify-end pb-4 ps-6'>
					<h2 className="text-4xl" id="slogan1">{t('auth.login.sloganLine1')}</h2>
					<h2 className="text-6xl" id="slogan2">{t('auth.login.sloganLine2')}</h2>
					<h2 className="text-8xl" id="slogan3">
						<Trans
							i18nKey="auth.login.sloganLine3"
							components={{ accent: <span className="text-primary" /> }}
						/>
					</h2>
					<p id="Description">{t('auth.login.description')}</p>
				</div>
			</div>
			<div id="bgRight" className="w-1/2 min-h-screen bg-base-100 flex flex-col items-center justify-center">
				<div id="loginCard" className="card w-3/4 flex flex-col rounded-lg bg-base-200 text-base-content">
					<div className="card-body p-2  flex flex-col items-center">
						<img id="logo"
							src={peerlyIcon}
							alt={t('brand.iconAlt')}
							className="w-30 h-30 ">
							</img>
						<h1 className='text-6xl' id="sign-up-title">{t('auth.register.title')}</h1>
						<p id="Message" className="text-base-content/60">{t('auth.register.welcome')}</p>
					</div>
					<form className="flex flex-col p-10 gap-y-4">
						<LabelInput label={t('auth.register.usernameLabel')} placeholder={t('auth.register.usernamePlaceholder')} value=""/>
						<LabelInput label={t('auth.register.emailLabel')} placeholder={t('auth.register.emailPlaceholder')} value=""/>
						<LabelInput label={t('auth.register.passwordLabel')} placeholder={t('auth.register.passwordPlaceholder')} password={true} value=""/>
						<LabelInput label={t('auth.register.confirmPasswordLabel')} placeholder={t('auth.register.confirmPasswordPlaceholder')} password={true} value=""/>
						<button id="connect" className="btn btn-primary">{t('auth.register.submit')}</button>
						<IntraAuthButton />
					</form>
					<div className="flex flex-col items-center pb-8">
						<div className='flex-row'>
							<span>{t('auth.register.alreadyHaveAccount')} </span>
							<Link to="/" className='text-primary'>{t('auth.register.backToLogin')}</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	</>
}

export default Register
