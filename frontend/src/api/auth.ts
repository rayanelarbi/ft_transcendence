

const URL = import.meta.env.VITE_BACKEND_URL;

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
	token: string
	user: {
		id: number
		email: string
		username: string
	}
}

export function isValidRep(data: unknown): data is customRep {
	if (typeof data !== 'object' || data === null) {
		return false;
	}

	
	const response = data as Record<string, unknown>;

	if (
		typeof response.message !== 'string' ||
		typeof response.token !== 'string' ||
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

// export async function auth<T extends object>(path: string, method: string, body: T){
// 	const response = await fetch(
// 		`${import.meta.env.VITE_BACKEND_URL}/`+path, {
// 		method,
// 		headers: {'Content-Type': 'application/json',},
// 		body: JSON.stringify(body),
// 		});
// 		return response;
// }

export async function registerApi(username: string, email: string, password: string):Promise<customRep> {
		const body:customRegBody = {
			username,
			email,
			password,
		};

		const response = await fetch(`${URL}/auth/register`, {
			method: 'POST',
			credentials: 'include',
			headers: {'Content-Type': 'application/json',},
			body: JSON.stringify(body),
		});
		console.log(response);
		if (!response.ok) {
			throw new Error('error')
		}
		const data:unknown = await response.json();
		console.log(data);
		if (!isValidRep(data)) {
			throw new Error('error')
		}
		console.log(data);
		return data;
}

export async function loginApi(email: string, password: string):Promise<customRep> {
		const body:customLogBody = {
			email,
			password,
		};

		const response = await fetch(`${URL}/auth/login`, {
			method: 'POST',
			credentials: 'include',
			headers: {'Content-Type': 'application/json',},
			body: JSON.stringify(body),
		});
		if (!response.ok) {
			throw new Error('error')
		}
		const data:unknown = await response.json();
		if (!isValidRep(data)) {
			throw new Error('error')
		}
		return data;
}
