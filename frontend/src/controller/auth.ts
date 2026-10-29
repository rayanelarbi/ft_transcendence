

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
		headers: {'Content-Type': 'application/json',},
		body: JSON.stringify(body),
    	});
		return response;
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