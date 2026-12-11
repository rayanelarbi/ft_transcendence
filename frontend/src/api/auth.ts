import Conf from '../config'
import { currentLanguage } from '../i18n/config'

export interface customLogBody {
	email: string
	password: string
}

export interface customRegBody {
	username: string
	email: string
	password: string
}

export interface customRep {
	message: string
	user: {
		id: number
		email: string
		username: string
	}
}

export class AuthApiError extends Error {
	status: number

	constructor(status: number) {
		super(`Authentication request failed (${status})`)
		this.name = 'AuthApiError'
		this.status = status
	}
}

export function isValidRep(data: unknown): data is customRep {
	if (typeof data !== 'object' || data === null) {
		return false;
	}

	const response = data as Record<string, unknown>;

	if (
		typeof response.message !== 'string' ||
		typeof response.user !== 'object' ||
		response.user === null
	) {
		return false;
	}

	const user = response.user as Record<string, unknown>;

	return (
		typeof user.id === 'number' &&
		typeof user.email === 'string' &&
		typeof user.username === 'string'
	);
}

export function post(path: string, body?: object) {
	return fetch(`${Conf.BACKEND_URL}/auth/${path}`, {
		method: 'POST',
		credentials: 'include',
		headers: body ? {'Content-Type': 'application/json'} : undefined,
		body: body ? JSON.stringify(body) : undefined,
	});
}

async function parseUserResponse(response: Response): Promise<customRep> {
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	const data: unknown = await response.json();
	if (!isValidRep(data)) {
		throw new AuthApiError(response.status);
	}
	return data;
}

// Creates the account and emails a confirmation link; there is no session until it is clicked
export async function registerApi(username: string, email: string, password: string): Promise<customRep> {
	return parseUserResponse(await post('register', { username, email, password, language: currentLanguage() }));
}

export type TwoFactorMethod = 'totp' | 'email'

// Either signed in, or the account uses two-factor authentication: the backend set the
// challenge cookie, and /auth/2fa/verify starts the session (see api/twoFactor.ts)
export type LoginResult =
	| { twoFactor: false; data: customRep }
	| { twoFactor: true; methods: TwoFactorMethod[] }

export async function loginApi(email: string, password: string): Promise<LoginResult> {
	const response = await post('login', { email, password });
	if (response.status === 200) {
		const data: { twoFactor?: { methods?: unknown } } = await response.json();
		const methods = data.twoFactor?.methods;
		if (!Array.isArray(methods) || methods.length === 0) {
			throw new AuthApiError(response.status);
		}
		return { twoFactor: true, methods: methods.filter((m): m is TwoFactorMethod => m === 'totp' || m === 'email') };
	}
	return { twoFactor: false, data: await parseUserResponse(response) };
}

export async function logoutApi(): Promise<void> {
	const response = await post('logout');
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
}

let pendingRefresh: Promise<boolean> | null = null;

// The backend rotates the refresh token on each use, so concurrent callers must share one request.
export function refreshSession(): Promise<boolean> {
	pendingRefresh ??= post('refresh')
		.then((response) => response.ok)
		.catch(() => false)
		.finally(() => { pendingRefresh = null; });
	return pendingRefresh;
}

// -- Email confirmation and 42 password --

// Confirms the email with the token of the link, and signs the user in
export async function verifyEmailApi(token: string): Promise<customRep> {
	return parseUserResponse(await post('verify_email', { token }));
}

// Sends a new confirmation link. The backend answers the same whether or not one was sent.
export async function resendVerificationApi(email: string): Promise<void> {
	const response = await post('resend_verification', { email, language: currentLanguage() });
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
}

// POST to a route that needs a session. The session cookie lasts 15 minutes:
// renew it once if the page stayed open longer.
export async function postWithSession(path: string, body?: object): Promise<Response> {
	let response = await post(path, body);
	if (response.status === 401 && await refreshSession()) {
		response = await post(path, body);
	}
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	return response;
}

// First password of an account created through 42 (needs a session)
export async function setPasswordApi(password: string): Promise<void> {
	await postWithSession('set_password', { password });
}

// -- Settings --

// Signs every other device out; this one keeps its session.
// 403: wrong current password / 429: too many attempts
export async function changePasswordApi(currentPassword: string, newPassword: string): Promise<void> {
	await postWithSession('change_password', { currentPassword, newPassword, language: currentLanguage() });
}

// Signs every other device out; this one keeps its session
export async function logoutOtherSessionsApi(): Promise<void> {
	await postWithSession('logout_others');
}

// Mails a confirmation link to the new address; the email changes once it is opened.
// 400: already this address / 403: wrong password / 409: used by another account / 429: too many requests
export async function changeEmailApi(newEmail: string, currentPassword: string): Promise<void> {
	await postWithSession('change_email', { newEmail, currentPassword, language: currentLanguage() });
}

// Target of the link sent to the new address. Returns the new address.
// 400: link invalid or expired / 409: address taken by another account meanwhile
export async function confirmEmailChangeApi(token: string): Promise<string> {
	const response = await post('confirm_email_change', { token, language: currentLanguage() });
	if (!response.ok) {
		throw new AuthApiError(response.status);
	}
	const data: { email?: unknown } = await response.json();
	if (typeof data.email !== 'string') {
		throw new AuthApiError(response.status);
	}
	return data.email;
}

// -- Password reset --

// sent: reset link emailed / intra: account signs in with 42 only / unknown: no account
export type ForgotPasswordStatus = 'sent' | 'intra' | 'unknown'

// Thrown with the reason the page shows
export class ResetApiError extends Error {
	reason: 'tooManyRequests' | 'invalidToken' | 'generic'

	constructor(reason: ResetApiError['reason']) {
		super(reason)
		this.name = 'ResetApiError'
		this.reason = reason
	}
}

function resetError(response: Response) {
	if (response.status === 429)
		return new ResetApiError('tooManyRequests')
	if (response.status === 400)
		return new ResetApiError('invalidToken')
	return new ResetApiError('generic')
}

export async function forgotPasswordApi(email: string, language: string): Promise<ForgotPasswordStatus> {
	const response = await post('forgot_password', { email, language });
	if (!response.ok) {
		throw resetError(response);
	}
	const data: { status?: unknown } = await response.json();
	if (data.status !== 'sent' && data.status !== 'intra' && data.status !== 'unknown') {
		throw new ResetApiError('generic');
	}
	return data.status;
}

export async function resetPasswordApi(token: string, password: string): Promise<void> {
	const response = await post('reset_password', { token, password });
	if (!response.ok) {
		throw resetError(response);
	}
}

// Deletes the account for good. 403: wrong password / 429: too many attempts
export async function deleteAccountApi(currentPassword: string): Promise<void> {
	await postWithSession('delete_account', { currentPassword, language: currentLanguage() });
}
