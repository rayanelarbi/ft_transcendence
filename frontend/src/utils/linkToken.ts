// Email links carry their token after "#" (/reset-password#token=...): browsers never send
// that part to the server, so the token stays out of the web server's access logs.
export function linkToken(hash: string): string {
  return new URLSearchParams(hash.replace(/^#/, '')).get('token') ?? ''
}
