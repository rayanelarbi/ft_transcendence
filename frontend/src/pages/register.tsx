import { useState, /*useEffect,*/ type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { peerlyRegisterMascot, peerlyIcon } from '../assets/index.ts'
import IntraAuthButton from '../components/IntraAuthButton'
import LabelInput from '../components/labelInput'
import LanguageSwitcher from '../components/LanguageSwitcher'

import { useCookies } from 'react-cookie'
// import { useJwt, decodeToken } from "react-jwt";

import { jwtDecode } from "jwt-decode";

// import Conf from '../config.ts';

type ValidationMessageKey =
	| 'validation.required'
	| 'validation.email'
	| 'validation.password'
	| 'validation.passwordMatch'
type StatusMessageKey = 'status.mockSuccess' | 'status.genericError'

function Register() {
	const { t } = useTranslation()
	// const [username, setUsername] = useState('')
	// const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [confirmPassword, setConfirmPassword] = useState('')
	const [errors, setErrors] = useState<{
		username?: ValidationMessageKey
		email?: ValidationMessageKey
		password?: ValidationMessageKey
		confirmPassword?: ValidationMessageKey
	}>({})
	const [formError, setFormError] = useState<StatusMessageKey | ''>('')
	const [success, setSuccess] = useState<StatusMessageKey | ''>('')
	const [isSubmitting, setIsSubmitting] = useState(false)

	type JwtPayload = {
		email?: string;
		username?: string;
	};

	const [cookies] = useCookies(['Cookie_Dough']);
	const token = cookies.Cookie_Dough;

	const jwt: JwtPayload | null = (() => {
		if (typeof token !== 'string' || !token) {
			return null;
	  }

		try {
			return jwtDecode<JwtPayload>(token);
		} catch {
			return null;
		}
	})();

	const validJwt = Boolean(
		jwt &&
		typeof jwt.email === 'string' &&
		typeof jwt.username === 'string'
	);

	const [email, setEmail] = useState(
		validJwt ? jwt!.email! : ''
	);

	const [username, setUsername] = useState(
		validJwt ? jwt!.username! : ''
	);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setFormError('');
		setSuccess('');

		const nextErrors: typeof errors = {}
		if (!username.trim())
			nextErrors.username = 'validation.required';
		if (!email.trim())
			nextErrors.email = 'validation.required';
		else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
			nextErrors.email = 'validation.email';
		if (!password)
			nextErrors.password = 'validation.required';
		else if (password.length < 8)
			nextErrors.password = 'validation.password';
		if (!confirmPassword)
			nextErrors.confirmPassword = 'validation.required';
		else if (password !== confirmPassword)
			nextErrors.confirmPassword = 'validation.passwordMatch';

		setErrors(nextErrors)
		if (Object.keys(nextErrors).length > 0)
			return ;

		setIsSubmitting(true);
		try {const response = await fetch(
    		`${import.meta.env.VITE_BACKEND_URL}/auth/register`, {
			method: 'POST',
			headers: {
            'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				username,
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

		console.log('Utilisateur enregistré :', data);
		setSuccess('status.mockSuccess');
			// /**
			//  * Block here should be replaced with fetch when backend is merged
			// **/
			// await new Promise((resolve) => setTimeout(resolve, 700));
			// console.log('[Peerly mock registration]', {
			// 	username,
			// 	email,
			// 	passwordLength: password.length,
			// 	confirmPasswordMatches: password === confirmPassword,
			// })
			// setSuccess('status.mockSuccess');
		} catch {
			setFormError('status.genericError');
		} finally {
			setIsSubmitting(false);
		}
	}

	return <>
		<div className="relative flex h-dvh flex-col overflow-hidden lg:flex-row">
			<div className="absolute right-4 top-4 z-20">
				<LanguageSwitcher />
			</div>

			<div id="bgLeft" className="hidden min-h-0 w-full flex-1 flex-col overflow-hidden bg-base-200 px-12 py-8 lg:flex lg:w-1/2">
				<div className="min-h-0 flex-1">
					<img id="pear" src={peerlyRegisterMascot} alt={t('brand.illustrationAlt')} className="h-full w-full object-contain" />
				</div>
				<div className="shrink-0 pb-4">
					<h2 className="text-4xl xl:text-6xl" id="slogan1">{t('auth.login.sloganLine1')}</h2>
					<h2 className="text-4xl xl:text-6xl" id="slogan2">{t('auth.login.sloganLine2')}</h2>
					<h2 className="text-5xl xl:text-8xl" id="slogan3">
						<Trans
							i18nKey="auth.login.sloganLine3"
							components={{ accent: <span className="text-primary" /> }}
						/>
					</h2>
					<p id="Description">{t('auth.login.description')}</p>
				</div>
			</div>
			<div id="bgRight" className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto overscroll-contain bg-base-100 px-4 py-8 sm:px-8 lg:w-1/2 lg:px-12 lg:py-8">
				<div id="loginCard" className="card my-auto flex w-full max-w-xl shrink-0 flex-col rounded-lg bg-base-200 text-base-content shadow-xl">
					<div className="card-body items-center p-6 sm:p-8">
						<img id="logo"
							src={peerlyIcon}
							alt={t('brand.iconAlt')}
							className="h-20 w-20 object-contain sm:h-24 sm:w-24" />
						<h1 className="text-center text-4xl sm:text-5xl" id="sign-up-title">{t('auth.register.title')}</h1>
						<p id="Message" className="text-base-content/60">{t('auth.register.welcome')}</p>
					</div>
					<form className="flex flex-col gap-y-4 px-6 pb-6 sm:px-10 sm:pb-10" onSubmit={handleSubmit} noValidate>
						<LabelInput label={t('auth.register.usernameLabel')} placeholder={t('auth.register.usernamePlaceholder')} name="username" autoComplete="username" value={username} error={errors.username ? t(errors.username) : undefined} disabled={isSubmitting} onChange={(event) => { setUsername(event.target.value); setErrors((current) => ({ ...current, username: undefined })) }} />
						<LabelInput label={t('auth.register.emailLabel')} placeholder={t('auth.register.emailPlaceholder')} type="email" name="email" autoComplete="email" value={email} error={errors.email ? t(errors.email) : undefined} disabled={isSubmitting} onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: undefined })) }} />
						<LabelInput label={t('auth.register.passwordLabel')} placeholder={t('auth.register.passwordPlaceholder')} name="password" autoComplete="new-password" password value={password} error={errors.password ? t(errors.password) : undefined} disabled={isSubmitting} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: undefined, confirmPassword: undefined })) }} />
						<LabelInput label={t('auth.register.confirmPasswordLabel')} placeholder={t('auth.register.confirmPasswordPlaceholder')} name="confirmPassword" autoComplete="new-password" password value={confirmPassword} error={errors.confirmPassword ? t(errors.confirmPassword) : undefined} disabled={isSubmitting} onChange={(event) => { setConfirmPassword(event.target.value); setErrors((current) => ({ ...current, confirmPassword: undefined })) }} />
						{formError && <div role="alert" className="alert alert-error">{t(formError)}</div>}
						{success && <div role="status" className="alert alert-success">{t(success)}</div>}
						<button id="connect" type="submit" disabled={isSubmitting} className="btn btn-primary">
							{isSubmitting && <span className="loading loading-spinner" aria-hidden="true" />}
							{isSubmitting ? t('status.loading') : t('auth.register.submit')}
						</button>
						<IntraAuthButton disabled={isSubmitting} />
					</form>
					<div className="flex flex-col items-center pb-8 text-center">
						<div>
							<span>{t('auth.register.alreadyHaveAccount')} </span>
							<Link
								to="/"
								onClick={(event) => isSubmitting && event.preventDefault()}
								aria-disabled={isSubmitting}
								className={`link link-primary ${isSubmitting ? 'pointer-events-none opacity-50' : ''}`}
							>{t('auth.register.backToLogin')}</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	</>
}

export default Register
