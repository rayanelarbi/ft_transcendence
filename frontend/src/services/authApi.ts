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
    return false
  }

  const response = data as Record<string, unknown>

  if (
    typeof response.message !== 'string' ||
    typeof response.user !== 'object' ||
    response.user === null
  ) {
    return false
  }

  const user = response.user as Record<string, unknown>

  return (
    typeof user.id === 'number' &&
    typeof user.email === 'string' &&
    typeof user.username === 'string'
  )
}

function post(path: string, body?: object) {
  return fetch(`${Conf.BACKEND_URL}/auth/${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function parseUserResponse(response: Response): Promise<customRep> {
  if (!response.ok) {
    throw new AuthApiError(response.status)
  }
  const data: unknown = await response.json()
  if (!isValidRep(data)) {
    throw new AuthApiError(response.status)
  }
  return data
}

// Creates the account and emails a confirmation link; there is no session until it is clicked
export async function registerApi(
  username: string,
  email: string,
  password: string,
): Promise<'registered' | 'user_exists'> {
  const response = await post('register', {
    username,
    email,
    password,
    language: currentLanguage(),
  })
  if (response.status === 200) {
    const data: unknown = await response.json()
    if (data && typeof data === 'object' && 'status' in data && data.status === 'user_exists')
      return 'user_exists'
    throw new AuthApiError(response.status)
  }
  await parseUserResponse(response)
  return 'registered'
}

type LoginResult =
  | { status: 'signed_in'; session: customRep }
  | { status: 'invalid_credentials' | 'email_not_verified' }

export async function loginApi(email: string, password: string): Promise<LoginResult> {
  const response = await post('login', { email, password })
  if (response.status === 401) return { status: 'invalid_credentials' }
  if (response.status === 403) return { status: 'email_not_verified' }
  if (!response.ok) throw new AuthApiError(response.status)

  const data: unknown = await response.json()
  if (response.status === 202 && isValidRep(data)) return { status: 'signed_in', session: data }

  if (
    response.status === 200 &&
    data &&
    typeof data === 'object' &&
    'status' in data &&
    (data.status === 'invalid_credentials' || data.status === 'email_not_verified')
  ) {
    return { status: data.status }
  }

  throw new AuthApiError(response.status)
}

const SESSION_EXPIRY_COOKIE = 'peerlyAccessExpiresAt'
const RENEW_BEFORE_EXPIRY_MS = 60_000
let pendingRefresh: Promise<boolean> | null = null
let signingOut = false

function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? locks.request('peerly-session-refresh', action) : action()
}

export async function logoutApi(): Promise<void> {
  signingOut = true
  try {
    await pendingRefresh
    const response = await withSessionLock(() => post('logout'))
    if (!response.ok) throw new AuthApiError(response.status)
  } finally {
    signingOut = false
  }
}

async function accessExpiresAt(): Promise<number | null> {
  if (typeof document === 'undefined') return null
  const prefix = `${SESSION_EXPIRY_COOKIE}=`
  const value =
    typeof cookieStore !== 'undefined'
      ? (await cookieStore.get(SESSION_EXPIRY_COOKIE).catch(() => null))?.value
      : document.cookie
          .split(';')
          .map((cookie) => cookie.trim())
          .find((cookie) => cookie.startsWith(prefix))
          ?.slice(prefix.length)
  const expiresAt = Number(value) * 1000
  return expiresAt > 0 && Number.isSafeInteger(expiresAt) ? expiresAt : null
}

// A refresh rotates the token. Share the request within a tab, and wait for
// another tab to finish before checking whether a new refresh is needed.
export function refreshSession(): Promise<boolean> {
  if (signingOut) return Promise.resolve(false)
  if (pendingRefresh) return pendingRefresh

  const previousExpiry = accessExpiresAt()
  const renew = async () => {
    const beforeWaiting = await previousExpiry
    const expiry = await accessExpiresAt()
    if (signingOut || (beforeWaiting !== null && expiry === null)) return false
    if (expiry !== null && expiry !== beforeWaiting && expiry > Date.now()) return true
    return (await post('refresh')).ok
  }

  pendingRefresh = withSessionLock(renew)
    .catch(() => false)
    .finally(() => {
      pendingRefresh = null
    })
  return pendingRefresh
}

export async function requestWithSession(send: () => Promise<Response>): Promise<Response> {
  if (signingOut) return new Response(null, { status: 401 })
  const expiresAt = await accessExpiresAt()
  if (expiresAt !== null && expiresAt - Date.now() <= RENEW_BEFORE_EXPIRY_MS) {
    const renewed = await refreshSession()
    if (!renewed && expiresAt <= Date.now()) return new Response(null, { status: 401 })
  }

  const expiryAtSend = await accessExpiresAt()
  if (signingOut) return new Response(null, { status: 401 })
  const response = await send()
  if (response.status !== 401) return response

  const expiryAfterResponse = await accessExpiresAt()
  const alreadyRenewed =
    expiryAfterResponse !== null &&
    expiryAfterResponse !== expiryAtSend &&
    expiryAfterResponse > Date.now()
  return alreadyRenewed || (await refreshSession()) ? send() : response
}

// -- Email confirmation and 42 password --

// Confirms the email with the token of the link, and signs the user in
export async function verifyEmailApi(token: string): Promise<customRep> {
  return parseUserResponse(await post('verify_email', { token }))
}

// Sends a new confirmation link. The backend answers the same whether or not one was sent.
export async function resendVerificationApi(email: string): Promise<void> {
  const response = await post('resend_verification', { email, language: currentLanguage() })
  if (!response.ok) {
    throw new AuthApiError(response.status)
  }
}

// POST to a route that needs a session. The session cookie lasts 15 minutes:
// renew it once if the page stayed open longer.
async function postWithSession(path: string, body?: object): Promise<void> {
  const response = await requestWithSession(() => post(path, body))
  if (!response.ok) {
    throw new AuthApiError(response.status)
  }
}

// First password of an account created through 42 (needs a session)
export async function setPasswordApi(password: string): Promise<void> {
  await postWithSession('set_password', { password })
}

// -- Settings --

// Signs every other device out; this one keeps its session.
// 403: wrong current password / 429: too many attempts
export async function changePasswordApi(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await postWithSession('change_password', {
    currentPassword,
    newPassword,
    language: currentLanguage(),
  })
}

// Signs every other device out; this one keeps its session
export async function logoutOtherSessionsApi(): Promise<void> {
  await postWithSession('logout_others')
}

// Mails a confirmation link to the new address; the email changes once it is opened.
// 400: already this address / 403: wrong password / 409: used by another account / 429: too many requests
export async function changeEmailApi(newEmail: string, currentPassword: string): Promise<void> {
  await postWithSession('change_email', { newEmail, currentPassword, language: currentLanguage() })
}

// Target of the link sent to the new address. Returns the new address.
// 400: link invalid or expired / 409: address taken by another account meanwhile
export async function confirmEmailChangeApi(token: string): Promise<string> {
  const response = await post('confirm_email_change', { token, language: currentLanguage() })
  if (!response.ok) {
    throw new AuthApiError(response.status)
  }
  const data: { email?: unknown } = await response.json()
  if (typeof data.email !== 'string') {
    throw new AuthApiError(response.status)
  }
  return data.email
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
  if (response.status === 429) return new ResetApiError('tooManyRequests')
  if (response.status === 400) return new ResetApiError('invalidToken')
  return new ResetApiError('generic')
}

export async function forgotPasswordApi(
  email: string,
  language: string,
): Promise<ForgotPasswordStatus> {
  const response = await post('forgot_password', { email, language })
  if (!response.ok) {
    throw resetError(response)
  }
  const data: { status?: unknown } = await response.json()
  if (data.status !== 'sent' && data.status !== 'intra' && data.status !== 'unknown') {
    throw new ResetApiError('generic')
  }
  return data.status
}

export async function resetPasswordApi(token: string, password: string): Promise<void> {
  const response = await post('reset_password', { token, password })
  if (!response.ok) {
    throw resetError(response)
  }
}

// Deletes the account for good. 403: wrong password / 429: too many attempts
export async function deleteAccountApi(currentPassword: string): Promise<void> {
  await postWithSession('delete_account', { currentPassword, language: currentLanguage() })
}
