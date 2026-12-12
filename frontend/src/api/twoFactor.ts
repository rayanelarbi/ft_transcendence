import Conf from '../config'
import { currentLanguage } from '../i18n/config'
import { AuthApiError, isValidRep, post, postWithSession, refreshSession, type customRep, type TwoFactorMethod } from './auth'

// -- Sign-in: second step. The challenge is in an httpOnly cookie set by /auth/login or the 42 callback. --

// Thrown by verifyTwoFactorApi on a wrong code, with the attempts the sign-in has left
export class TwoFactorCodeError extends Error {
	attemptsLeft: number | null

	constructor(attemptsLeft: number | null) {
		super('Invalid two-factor code')
		this.name = 'TwoFactorCodeError'
		this.attemptsLeft = attemptsLeft
	}
}

// No more email codes for this sign-in: waiting will not help, only signing in again
export class TwoFactorEmailLimitError extends Error {
	constructor() {
		super('No more two-factor email codes for this sign-in')
		this.name = 'TwoFactorEmailLimitError'
	}
}

// The methods of the sign-in in progress. 401: none, or expired.
export async function getTwoFactorChallengeApi(): Promise<TwoFactorMethod[]> {
	const response = await fetch(`${Conf.BACKEND_URL}/auth/2fa/challenge`, { credentials: 'include' });
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	const data: { methods?: unknown } = await response.json();
	if (!Array.isArray(data.methods)) {
		throw new AuthApiError(response.status);
	}
	return data.methods.filter((m): m is TwoFactorMethod => m === 'totp' || m === 'email');
}

// Emails a sign-in code. 429: wait before asking again (TwoFactorEmailLimitError: no more codes
// for this sign-in) / 401: sign-in expired
export async function sendTwoFactorEmailCodeApi(): Promise<void> {
	const response = await post('2fa/email_code', { language: currentLanguage() });
	if (response.status === 429) {
		const data: { limitReached?: unknown } = await response.json().catch(() => ({}));
		if (data.limitReached === true)
			throw new TwoFactorEmailLimitError();
	}
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
}

// Starts the session. TwoFactorCodeError: wrong code / AuthApiError 401: sign-in expired, start again
export async function verifyTwoFactorApi(method: TwoFactorMethod, code: string): Promise<customRep> {
	const response = await post('2fa/verify', { method, code });
	if (response.status === 400) {
		const data: { attemptsLeft?: unknown } = await response.json().catch(() => ({}));
		throw new TwoFactorCodeError(typeof data.attemptsLeft === 'number' ? data.attemptsLeft : null);
	}
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	const data: unknown = await response.json();
	if (!isValidRep(data)) {
		throw new AuthApiError(response.status);
	}
	return data;
}

// -- Settings (need a session) --

export type TwoFactorStatus = {
	totp: boolean
	email: boolean
}

export async function getTwoFactorStatusApi(): Promise<TwoFactorStatus> {
	const get = () => fetch(`${Conf.BACKEND_URL}/auth/2fa`, { credentials: 'include' });
	let response = await get();
	if (response.status === 401 && await refreshSession()) {
		response = await get();
	}
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	return response.json();
}

// First step of the authenticator setup. 403: wrong password
export async function startTotpSetupApi(currentPassword: string): Promise<{ secret: string; uri: string }> {
	const response = await postWithSession('2fa/totp/setup', { currentPassword });
	return response.json();
}

// 400: wrong code
export async function confirmTotpApi(code: string): Promise<void> {
	await postWithSession('2fa/totp/confirm', { code });
}

// 403: wrong password
export async function enableEmailTwoFactorApi(currentPassword: string): Promise<void> {
	await postWithSession('2fa/email/enable', { currentPassword });
}

// 403: wrong password
export async function disableTwoFactorApi(method: TwoFactorMethod, currentPassword: string): Promise<void> {
	await postWithSession('2fa/disable', { method, currentPassword, language: currentLanguage() });
}
