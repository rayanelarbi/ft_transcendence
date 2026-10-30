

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

function isValidRep(data:customRep):boolean {
	return data !== null
		&& typeof data.message === 'string'
		&& typeof data.token === 'string'
		&& typeof data.user.id === 'number'
		&& typeof data.user.email === 'string'
		&& typeof data.user.username === 'string'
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

export async function registerApi(username: string, email: string, password: string) {
		const body:customRegBody = {
			username,
			email,
			password,
		};

		const response = await fetch(`${URL}/auth/register`, {
			method: 'POST',
			headers: {'Content-Type': 'application/json',},
			body: JSON.stringify(body),
		});
		if (!response.ok) {
			throw new Error('error')
		}
		const data:customRep = await response.json();
		if (!isValidRep(data)) {
			throw new Error('error')
		}
		return data;
}

export async function loginApi(email: string, password: string) {
		const body:customLogBody = {
			email,
			password,
		};

		const response = await fetch(`${URL}/auth/login`, {
			method: 'POST',
			headers: {'Content-Type': 'application/json',},
			body: JSON.stringify(body),
		});
		if (!response.ok) {
			throw new Error('error')
		}
		const data:customRep = await response.json();
		if (!isValidRep(data)) {
			throw new Error('error')
		}
		return data;
}
