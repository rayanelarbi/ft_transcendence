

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

export async function auth<T extends object>(path: string, method: string, body: T){
	const response = await fetch(
    	`${import.meta.env.VITE_BACKEND_URL}/`+path, {
		method,
		credentials: 'include',
		headers: {'Content-Type': 'application/json',},
		body: JSON.stringify(body),
    	});
		return response;
}

export async function registerController(username: string, email: string, password: string) {
		const body = {
			username,
			email,
			password
		}
		
		const response = await fetch(`${URL}/auth/register`, {
			method: 'POST',
			headers: {'Content-Type': 'application/json',},
			body: JSON.stringify(body),
		});
		
		if (!response.ok) {
			return null;
		}
		
		const data = response.json();
		return data;
} 
// export async function login(path: string, method: string, body: customLogBody){
// 	const response = await fetch(
//     	`${import.meta.env.VITE_BACKEND_URL}/`+path, {
// 		method,
// 		headers: {'Content-Type': 'application/json',},
// 		body: JSON.stringify(body),
//     	});
// 		return response;
// }

// export async function register(path: string, method: string, body: customRegBody){
// 	const response = await fetch(
//     	`${import.meta.env.VITE_BACKEND_URL}/`+path, {
// 		method,
// 		headers: {'Content-Type': 'application/json',},
// 		body: JSON.stringify(body),
//     	});
// 		return response;
// }