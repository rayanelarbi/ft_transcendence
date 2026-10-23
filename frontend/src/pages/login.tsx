import { useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyDefaultLogo, peerlyIcon } from '../assets/index.ts'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/labelInput'
import LanguageSwitcher from '../components/LanguageSwitcher'

type ValidationMessageKey = 'validation.required' | 'validation.email'
type StatusMessageKey = 'status.mockSuccess' | 'status.genericError'

import { useCookies } from 'react-cookie'
import { useJwt, decodeToken } from "react-jwt";

function Login() {

	const [cookies, setCookie, removeCookie] = useCookies(['Cookie_Dough']);
	console.log(cookies)
	console.log(setCookie)
	console.log(removeCookie)
	console.log(useJwt(cookies.Cookie_Dough))
	console.log(decodeToken(cookies.Cookie_Dough))


	const { t } = useTranslation()
	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [errors, setErrors] = useState<{ email?: ValidationMessageKey; password?: ValidationMessageKey }>({})
	const [formError, setFormError] = useState<StatusMessageKey | ''>('')
	const [success, setSuccess] = useState<StatusMessageKey | ''>('')
	const [isSubmitting, setIsSubmitting] = useState(false)

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setFormError('');
		setSuccess('');

	const nextErrors: typeof errors = {};
	if (!email.trim())
		nextErrors.email = 'validation.required';
	else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
		nextErrors.email = 'validation.email';
	if (!password)
		nextErrors.password = 'validation.required';

	setErrors(nextErrors);
	if (Object.keys(nextErrors).length > 0)
		return ;

	setIsSubmitting(true);
	try {
		const response = await fetch(
    	`${import.meta.env.VITE_BACKEND_URL}/auth/login`, {
		method: 'POST',
		headers: {
        'Content-Type': 'application/json',
		},
		body: JSON.stringify({
				email,
				password,
			}),
    	});
		const data = await response.json();

		if (!response.ok) {
			setFormError('status.genericError');
			console.error('Erreur backend :', data);
			return;
		}
		console.log('User registred', data);
		setSuccess('status.mockSuccess');
	}

		/**
		 * Block here should be replaced with fetch when backend is merged
		**/
		// await new Promise((resolve) => setTimeout(resolve, 700));
		// console.log('[Peerly mock login]', { email, passwordLength: password.length });
		// setSuccess('status.mockSuccess');
		// }
	catch {
		setFormError('status.genericError');
		}
	finally {
		setIsSubmitting(false);
		}
	}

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
					<form className="flex flex-col gap-y-4 px-6 pb-6 sm:px-10 sm:pb-10" onSubmit={handleSubmit} noValidate>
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
								setEmail(event.target.value);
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
							onChange={(event) => {
								setPassword(event.target.value);
								setErrors((current) => ({ ...current, password: undefined }))
							}}
						/>
						{formError && <div role="alert" className="alert alert-error">{t(formError)}</div>}
						{success && <div role="status" className="alert alert-success">{t(success)}</div>}
						<button id="connect" type="submit" disabled={isSubmitting} className="btn btn-primary">
							{isSubmitting && <span className="loading loading-spinner" aria-hidden="true" />}
							{isSubmitting ? t('status.loading') : t('auth.login.submit')}
						</button>
						<IntraAuthButton disabled={isSubmitting} />
					</form>
					<div className="flex flex-col items-center gap-2 pb-8 text-center">
						<Link
							to="/forgot-password"
							onClick={(event) => isSubmitting && event.preventDefault()}
							aria-disabled={isSubmitting}
							className={`link link-hover link-primary ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
						>{t('auth.login.forgotPassword')}</Link>
						<div>
							<span>{t('auth.login.newToPeerly')} </span>
							<Link
								to="/register"
								onClick={(event) => isSubmitting && event.preventDefault()}
								aria-disabled={isSubmitting}
								className={`link link-primary ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
							>{t('auth.login.register')}</Link>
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
