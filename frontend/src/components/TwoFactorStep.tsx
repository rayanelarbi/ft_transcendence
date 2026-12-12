import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AuthApiError, type TwoFactorMethod } from '../api/auth'
import { sendTwoFactorEmailCodeApi, TwoFactorCodeError, TwoFactorEmailLimitError, verifyTwoFactorApi } from '../api/twoFactor'

type TwoFactorStepProps = {
	methods: TwoFactorMethod[]
	// The session is started
	onSignedIn: () => void
	// The sign-in expired or ran out of attempts: back to the first step
	onRestart: () => void
}

type FormError = 'invalidCode' | 'expired' | 'emailWait' | 'emailLimit' | 'generic'

const RESEND_DELAY_S = 30

// Second step of a sign-in with two-factor authentication: a code from the authenticator app
// or from an email. Used after the password and after the 42 sign-in.
function TwoFactorStep({ methods, onSignedIn, onRestart }: TwoFactorStepProps) {
	const { t } = useTranslation()
	const [method, setMethod] = useState<TwoFactorMethod>(methods[0] ?? 'totp')
	const [code, setCode] = useState('')
	const [formError, setFormError] = useState<FormError | null>(null)
	const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null)
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [emailState, setEmailState] = useState<'idle' | 'sending' | 'sent'>('idle')
	const [resendIn, setResendIn] = useState(0)
	// No more email codes for this sign-in: only signing in again gives new ones
	const [emailLimitReached, setEmailLimitReached] = useState(false)
	const inputRef = useRef<HTMLInputElement>(null)
	const autoSent = useRef(false)

	useEffect(() => {
		if (resendIn <= 0)
			return
		const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
		return () => clearTimeout(timer)
	}, [resendIn])

	const sendEmailCode = useCallback(async () => {
		setFormError(null)
		setEmailState((current) => current === 'sent' ? current : 'sending')
		try {
			await sendTwoFactorEmailCodeApi()
			setEmailState('sent')
			setResendIn(RESEND_DELAY_S)
		} catch (error) {
			setEmailState((current) => current === 'sent' ? current : 'idle')
			if (error instanceof TwoFactorEmailLimitError) {
				setEmailLimitReached(true)
				setFormError('emailLimit')
			}
			else if (error instanceof AuthApiError && error.status === 401)
				setFormError('expired')
			else if (error instanceof AuthApiError && error.status === 429)
				setFormError('emailWait')
			else
				setFormError('generic')
		}
	}, [])

	// The email code is sent as soon as that method is shown, once per sign-in
	useEffect(() => {
		if (method === 'email' && !autoSent.current) {
			autoSent.current = true
			void sendEmailCode()
		}
	}, [method, sendEmailCode])

	const switchTo = (next: TwoFactorMethod) => {
		setMethod(next)
		setCode('')
		setFormError(null)
		inputRef.current?.focus()
	}

	const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (code.length !== 6)
			return
		setFormError(null)
		setIsSubmitting(true)
		try {
			await verifyTwoFactorApi(method, code)
			onSignedIn()
		} catch (error) {
			if (error instanceof TwoFactorCodeError) {
				setFormError('invalidCode')
				setAttemptsLeft(error.attemptsLeft)
				setCode('')
			} else if (error instanceof AuthApiError && error.status === 401) {
				setFormError('expired')
			} else {
				setFormError('generic')
			}
		} finally {
			setIsSubmitting(false)
		}
	}

	const expired = formError === 'expired'

	return (
		<>
			<h1 id="two-factor-title" className="peer-auth-title text-center text-[28px]">{t('twoFactor.signIn.title')}</h1>
			<p className="mt-2 text-center text-[15px] text-base-content/60">
				{method === 'totp' && t('twoFactor.signIn.totpHint')}
				{method === 'email' && t(`twoFactor.signIn.${emailState === 'sent' ? 'emailSent' : emailState === 'sending' ? 'emailSending' : 'emailIdle'}`)}
			</p>
			<form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
				<label className="flex flex-col gap-2">
					<span className="peer-label">{t('twoFactor.signIn.codeLabel')}</span>
					<input
						ref={inputRef}
						className={`peer-input text-center font-mono text-2xl tracking-[0.3em] ${formError === 'invalidCode' ? 'peer-input-error' : ''}`}
						name="code"
						value={code}
						autoFocus
						autoComplete="one-time-code"
						inputMode="numeric"
						maxLength={6}
						placeholder="123456"
						disabled={isSubmitting || expired}
						aria-invalid={formError === 'invalidCode'}
						onChange={(event) => {
							setCode(event.target.value.replace(/\D/g, ''))
							if (formError === 'invalidCode') setFormError(null)
						}}
					/>
				</label>

				{formError && (
					<div role="alert" className="peer-alert peer-alert-error">
						<span>
							{t(`twoFactor.signIn.errors.${formError}`)}
							{formError === 'invalidCode' && attemptsLeft !== null && ` ${t('twoFactor.signIn.attemptsLeft', { count: attemptsLeft })}`}
						</span>
					</div>
				)}

				{expired ? (
					<button type="button" className="peer-btn peer-btn-primary mt-2 w-full" onClick={onRestart}>
						{t('twoFactor.signIn.restart')}
					</button>
				) : (
					<button type="submit" disabled={isSubmitting || code.length !== 6} className="peer-btn peer-btn-primary mt-2 w-full">
						{isSubmitting && <span className="peer-loading" aria-hidden="true" />}
						{isSubmitting ? t('status.loading') : t('twoFactor.signIn.submit')}
					</button>
				)}
			</form>

			{!expired && (
				<div className="mt-6 flex flex-col items-center gap-2 text-[15px]">
					{method === 'email' && !emailLimitReached && (
						<button type="button" className="peer-link" disabled={resendIn > 0 || emailState === 'sending'} onClick={() => void sendEmailCode()}>
							{resendIn > 0 ? t('twoFactor.signIn.resendIn', { count: resendIn }) : t(emailState === 'sent' ? 'twoFactor.signIn.resend' : 'twoFactor.signIn.sendCode')}
						</button>
					)}
					{method !== 'totp' && methods.includes('totp') && (
						<button type="button" className="peer-link" onClick={() => switchTo('totp')}>{t('twoFactor.signIn.useTotp')}</button>
					)}
					{method !== 'email' && methods.includes('email') && (
						<button type="button" className="peer-link" onClick={() => switchTo('email')}>{t('twoFactor.signIn.useEmail')}</button>
					)}
					<button type="button" className="peer-link text-base-content/60" onClick={onRestart}>{t('twoFactor.signIn.cancel')}</button>
				</div>
			)}
		</>
	)
}

export default TwoFactorStep
