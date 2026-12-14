import bcrypt from 'bcrypt'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeEmail, confirmEmailChange } from '../src/controller/auth.ts'
import * as authService from '../src/service/auth.ts'
import * as mail from '../src/service/mail.ts'
import { hashToken } from '../src/service/token.ts'

vi.mock('../src/service/auth.ts')
vi.mock('../src/service/mail.ts')

const SESSION = 'current-session-hash'
const PASSWORD = 'my-password'

const app = {
  config: { FRONTEND_URL: 'https://peerly.test' },
} as never

const user = {
  id: 7,
  email: 'ada@peerly.test',
  username: 'ada',
  password: bcrypt.hashSync(PASSWORD, 4),
  sessionToken: SESSION,
}

function fakeReply() {
  const reply = {
    status: 0,
    body: undefined as unknown,
    code(status: number) {
      reply.status = status
      return reply
    },
    send(body?: unknown) {
      reply.body = body
      return reply
    },
  }
  return reply
}

function changeRequest(body: {
  newEmail: string
  currentPassword: string
  language?: 'en' | 'fr' | 'es'
}) {
  return { user: { id: user.id, sessionToken: SESSION }, body } as never
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(authService.getUserById).mockResolvedValue(user as never)
  vi.mocked(authService.getUserByEmail).mockResolvedValue(null as never)
})

describe('changeEmail', () => {
  it('refuses a wrong password with 403', async () => {
    const reply = fakeReply()
    await changeEmail(
      app,
      changeRequest({ newEmail: 'new@peerly.test', currentPassword: 'wrong' }),
      reply as never,
    )

    expect(reply.status).toBe(403)
    expect(authService.createEmailChangeToken).not.toHaveBeenCalled()
  })

  it('refuses the current address', async () => {
    const reply = fakeReply()
    await changeEmail(
      app,
      changeRequest({ newEmail: user.email, currentPassword: PASSWORD }),
      reply as never,
    )

    expect(reply.status).toBe(400)
  })

  it('refuses an address used by another account', async () => {
    vi.mocked(authService.getUserByEmail).mockResolvedValue({ id: 9 } as never)
    const reply = fakeReply()
    await changeEmail(
      app,
      changeRequest({ newEmail: 'taken@peerly.test', currentPassword: PASSWORD }),
      reply as never,
    )

    expect(reply.status).toBe(409)
    expect(mail.sendEmailChangeConfirmation).not.toHaveBeenCalled()
  })

  it('saves only the hash of the token and mails the link to the new address', async () => {
    const reply = fakeReply()
    await changeEmail(
      app,
      changeRequest({ newEmail: 'new@peerly.test', currentPassword: PASSWORD, language: 'fr' }),
      reply as never,
    )

    expect(reply.status).toBe(202)
    const [, userId, newEmail, tokenHash] = vi.mocked(authService.createEmailChangeToken).mock
      .calls[0]
    expect(userId).toBe(user.id)
    expect(newEmail).toBe('new@peerly.test')

    const [, to, username, link, language] = vi.mocked(mail.sendEmailChangeConfirmation).mock
      .calls[0]
    expect(to).toBe('new@peerly.test')
    expect(username).toBe('ada')
    expect(language).toBe('fr')
    const token = link.split('#token=')[1]
    expect(link.startsWith('https://peerly.test/confirm-email#token=')).toBe(true)
    expect(hashToken(token)).toBe(tokenHash)
  })
})

describe('confirmEmailChange', () => {
  const request = { body: { token: 'raw-token', language: 'es' } } as never

  it('refuses an unknown, used or expired token', async () => {
    vi.mocked(authService.confirmEmailChangeWithToken).mockResolvedValue(null)
    const reply = fakeReply()
    await confirmEmailChange(app, request, reply as never)

    expect(reply.status).toBe(400)
    expect(mail.sendEmailChangedAlert).not.toHaveBeenCalled()
  })

  it('answers 409 when another account took the address meanwhile', async () => {
    vi.mocked(authService.confirmEmailChangeWithToken).mockRejectedValue(new Error('unique'))
    vi.mocked(authService.isUniqueViolation).mockReturnValue(true)
    const reply = fakeReply()
    await confirmEmailChange(app, request, reply as never)

    expect(reply.status).toBe(409)
  })

  it('looks the token up by its hash and alerts the previous address', async () => {
    vi.mocked(authService.confirmEmailChangeWithToken).mockResolvedValue({
      user: { ...user, email: 'new@peerly.test' },
      previousEmail: user.email,
    } as never)
    const reply = fakeReply()
    await confirmEmailChange(app, request, reply as never)

    expect(authService.confirmEmailChangeWithToken).toHaveBeenCalledWith(
      app,
      hashToken('raw-token'),
    )
    expect(reply.status).toBe(200)
    expect(reply.body).toEqual({ email: 'new@peerly.test' })
    expect(mail.sendEmailChangedAlert).toHaveBeenCalledWith(
      app,
      user.email,
      'new@peerly.test',
      'https://peerly.test',
      'es',
    )
  })

  it('still confirms when the alert cannot be sent', async () => {
    vi.mocked(authService.confirmEmailChangeWithToken).mockResolvedValue({
      user: { ...user, email: 'new@peerly.test' },
      previousEmail: user.email,
    } as never)
    vi.mocked(mail.sendEmailChangedAlert).mockRejectedValue(new Error('SMTP down'))
    const reply = fakeReply()
    await confirmEmailChange(app, request, reply as never)

    expect(reply.status).toBe(200)
  })
})
