import bcrypt from 'bcrypt'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changePassword, logoutOtherSessions } from '../src/controller/auth.ts'
import * as authService from '../src/service/auth.ts'
import * as mail from '../src/service/mail.ts'

vi.mock('../src/service/auth.ts')
vi.mock('../src/service/mail.ts')

const SESSION = 'current-session-hash'
const CURRENT_PASSWORD = 'old-password'
const PASSWORD_HASH = bcrypt.hashSync(CURRENT_PASSWORD, 4)

const app = {
  jwt: { sign: () => 'signed-jwt' },
  config: { FRONTEND_URL: 'https://peerly.test' },
} as never

const user = {
  id: 7,
  email: 'ada@peerly.test',
  username: 'ada',
  password: PASSWORD_HASH,
  sessionToken: SESSION,
}

// Records what the controller answers
function fakeReply() {
  const reply = {
    status: 0,
    body: undefined as unknown,
    cookies: [] as string[],
    code(status: number) {
      reply.status = status
      return reply
    },
    send(body?: unknown) {
      reply.body = body
      return reply
    },
    setCookie(name: string) {
      reply.cookies.push(name)
      return reply
    },
  }
  return reply
}

function changeRequest(body: {
  currentPassword: string
  newPassword: string
  language?: 'en' | 'fr' | 'es'
}) {
  return { user: { id: user.id, sessionToken: SESSION }, body } as never
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(authService.getUserById).mockResolvedValue(user as never)
  vi.mocked(authService.updatePasswordAndSession).mockResolvedValue(user as never)
  vi.mocked(authService.replaceSession).mockResolvedValue(user as never)
})

describe('changePassword', () => {
  it('refuses a wrong current password with 403, not 401', async () => {
    const reply = fakeReply()
    await changePassword(
      app,
      changeRequest({ currentPassword: 'wrong', newPassword: 'new-password' }),
      reply as never,
    )

    expect(reply.status).toBe(403)
    expect(authService.updatePasswordAndSession).not.toHaveBeenCalled()
    expect(mail.sendPasswordChangedEmail).not.toHaveBeenCalled()
  })

  it('refuses a session that was replaced meanwhile', async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({
      ...user,
      sessionToken: 'other',
    } as never)
    const reply = fakeReply()
    await changePassword(
      app,
      changeRequest({ currentPassword: CURRENT_PASSWORD, newPassword: 'new-password' }),
      reply as never,
    )

    expect(reply.status).toBe(401)
  })

  it('saves a hash of the new password with a new session, and sends new cookies', async () => {
    const reply = fakeReply()
    await changePassword(
      app,
      changeRequest({ currentPassword: CURRENT_PASSWORD, newPassword: 'new-password' }),
      reply as never,
    )

    expect(reply.status).toBe(204)
    const [, userId, currentSession, passwordHash, newSession] = vi.mocked(
      authService.updatePasswordAndSession,
    ).mock.calls[0]
    expect(userId).toBe(user.id)
    expect(currentSession).toBe(SESSION)
    expect(newSession).not.toBe(SESSION)
    expect(await bcrypt.compare('new-password', passwordHash)).toBe(true)
    expect(reply.cookies).toEqual(['sessionToken42', 'refreshToken42', 'peerlyAccessExpiresAt'])
  })

  it('emails the account in its language', async () => {
    await changePassword(
      app,
      changeRequest({
        currentPassword: CURRENT_PASSWORD,
        newPassword: 'new-password',
        language: 'fr',
      }),
      fakeReply() as never,
    )

    expect(mail.sendPasswordChangedEmail).toHaveBeenCalledWith(
      app,
      user.email,
      'https://peerly.test/forgot-password',
      'fr',
    )
  })

  it('still succeeds when the email cannot be sent', async () => {
    vi.mocked(mail.sendPasswordChangedEmail).mockRejectedValue(new Error('SMTP down'))
    const reply = fakeReply()
    await changePassword(
      app,
      changeRequest({ currentPassword: CURRENT_PASSWORD, newPassword: 'new-password' }),
      reply as never,
    )

    expect(reply.status).toBe(204)
  })
})

describe('logoutOtherSessions', () => {
  it('replaces the session and keeps this device signed in', async () => {
    const reply = fakeReply()
    await logoutOtherSessions(
      app,
      { user: { id: user.id, sessionToken: SESSION } } as never,
      reply as never,
    )

    expect(reply.status).toBe(204)
    const [, userId, currentSession, newSession] = vi.mocked(authService.replaceSession).mock
      .calls[0]
    expect(userId).toBe(user.id)
    expect(currentSession).toBe(SESSION)
    expect(newSession).not.toBe(SESSION)
    expect(reply.cookies).toEqual(['sessionToken42', 'refreshToken42', 'peerlyAccessExpiresAt'])
  })

  it('answers 401 when the session was already replaced', async () => {
    vi.mocked(authService.replaceSession).mockResolvedValue(null as never)
    const reply = fakeReply()
    await logoutOtherSessions(
      app,
      { user: { id: user.id, sessionToken: SESSION } } as never,
      reply as never,
    )

    expect(reply.status).toBe(401)
    expect(reply.cookies).toHaveLength(0)
  })
})
