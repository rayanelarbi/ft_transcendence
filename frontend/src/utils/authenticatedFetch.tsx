import { refreshSession } from "../api/auth";

// fetch with the session cookies. On 401, refreshes the session once and retries.
// Uses the shared refreshSession(): the backend rotates the refresh token on each use,
// so parallel 401s must not each send their own /auth/refresh.
export async function authenticatedFetch(
    url: string,
    options: RequestInit = {}
): Promise<Response> {
    let response = await fetch(url, {
        ...options,
        credentials: "include"
    });

    if (response.status === 401) {
        if (!(await refreshSession())) {
            throw new Error("Session expired");
        }

        response = await fetch(url, {
            ...options,
            credentials: "include"
        });
    }

    return response;
}
