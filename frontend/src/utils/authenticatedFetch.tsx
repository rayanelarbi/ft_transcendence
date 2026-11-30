import Conf from "../config";

export async function authenticatedFetch(
    url: string,
    options: RequestInit = {}
): Promise<Response> {
    let response = await fetch(url, {
        ...options,
        credentials: "include"
    });

    if (response.status === 401) {

        const refreshResponse = await fetch(
            `${Conf.BACKEND_URL}/auth/refresh`,
            {
                method: "POST",
                credentials: "include"
            }
        );

        if (!refreshResponse.ok) {
            throw new Error("Session expired");
        }

        response = await fetch(url, {
            ...options,
            credentials: "include"
        });
    }

    return response;
}
