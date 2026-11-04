import Conf from '../config'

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

function post(path: string, body?: customLogBody | customRegBody) {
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

export async function registerApi(username: string, email: string, password: string): Promise<customRep> {
	return parseUserResponse(await post('register', { username, email, password }));
}

export async function loginApi(email: string, password: string): Promise<customRep> {
	return parseUserResponse(await post('login', { email, password }));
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
