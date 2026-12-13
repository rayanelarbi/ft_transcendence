import bcrypt from 'bcrypt'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { login } from '../src/controller/auth.ts'
import * as tfa from '../src/controller/twoFactor.ts'
import * as authService from '../src/service/auth.ts'
import * as tfaService from '../src/service/twoFactor.ts'
import * as mail from '../src/service/mail.ts'
import { generate } from 'otplib'
import { generateTotpSecret } from '../src/service/totp.ts'

vi.mock('../src/service/auth.ts')
vi.mock('../src/service/mail.ts')
vi.mock('../src/service/analytics.ts')
// Only the database functions are faked; enabledMethods and the limits stay real
vi.mock('../src/service/twoFactor.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/service/twoFactor.ts')>()
  const faked = Object.fromEntries(Object.entries(real).map(([name, value]) => [name, typeof value === 'function' ? vi.fn() : value]))
  return { ...faked, enabledMethods: real.enabledMethods }
})

const SECRET = generateTotpSecret()
const currentCode = () => generate({ secret: SECRET })
const PASSWORD = 'correct-password'
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4)
const SESSION = 'current-session'

const app = {
  jwt: { sign: () => 'signed-jwt' },
  config: { FRONTEND_URL: 'https://peerly.test', ADMIN_EMAILS: '' },
} as never

const baseUser = {
  id: 7,
  email: 'ada@peerly.test',
  username: 'ada',
  password: PASSWORD_HASH,
  emailVerified: true,
  sessionToken: SESSION,
  twoFactorEmail: false,
  totpEnabled: false,
  totpSecret: null as string | null,
  totpLastStep: null as number | null,
}

// Records what the controller answers
function fakeReply() {
  const reply = {
    status: 0,
    body: undefined as unknown,
    cookies: [] as string[],
    cleared: [] as string[],
    code(status: number) { reply.status = status; return reply },
    send(body?: unknown) { reply.body = body; return reply },
    setCookie(name: string) { reply.cookies.push(name); return reply },
    clearCookie(name: string) { reply.cleared.push(name); return reply },
  }
  return reply
}

const challenge = { id: 3, userId: 7, attempts: 0, emailCodeHash: null as string | null, emailCodeSentAt: null as Date | null, emailCodesSent: 0 }
const withChallenge = (body: object = {}) => ({ cookies: { [tfa.CHALLENGE_COOKIE]: 'challenge-token' }, body }) as never
const withSession = (body: object = {}) => ({ user: { id: 7, sessionToken: SESSION }, body }) as never

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('login', () => {
  it('starts a challenge instead of a session when two-factor authentication is on', async () => {
    vi.mocked(authService.getUserByEmail).mockResolvedValue({ ...baseUser, totpEnabled: true, twoFactorEmail: true } as never)
    const reply = fakeReply()
    await login(app, { body: { email: baseUser.email, password: PASSWORD } } as never, reply as never)

    expect(reply.status).toBe(200)
    expect(reply.body).toMatchObject({ twoFactor: { methods: ['totp', 'email'] } })
    expect(reply.cookies).toEqual([tfa.CHALLENGE_COOKIE])
    expect(authService.startSession).not.toHaveBeenCalled()
    const [, userId, tokenHash] = vi.mocked(tfaService.createChallenge).mock.calls[0]
    expect(userId).toBe(7)
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('asks nothing more of a wrong password', async () => {
    vi.mocked(authService.getUserByEmail).mockResolvedValue({ ...baseUser, totpEnabled: true } as never)
    const reply = fakeReply()
    await login(app, { body: { email: baseUser.email, password: 'wrong' } } as never, reply as never)

    expect(reply.status).toBe(401)
    expect(tfaService.createChallenge).not.toHaveBeenCalled()
  })

  it('signs in directly without two-factor authentication', async () => {
    vi.mocked(authService.getUserByEmail).mockResolvedValue(baseUser as never)
    const reply = fakeReply()
    await login(app, { body: { email: baseUser.email, password: PASSWORD } } as never, reply as never)

    expect(reply.status).toBe(202)
    expect(tfaService.createChallenge).not.toHaveBeenCalled()
  })
})

describe('verify', () => {
  const totpUser = { ...baseUser, totpEnabled: true, totpSecret: SECRET }

  it('refuses a request without a valid challenge', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue(null)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: '123456' }), reply as never)

    expect(reply.status).toBe(401)
    expect(reply.cleared).toContain(tfa.CHALLENGE_COOKIE)
    expect(reply.cookies).toEqual([])
  })

  it('starts the session with a valid TOTP code', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(4)
    vi.mocked(tfaService.completeChallenge).mockResolvedValue(totpUser as never)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: await currentCode() }), reply as never)

    expect(reply.status).toBe(202)
    expect(reply.cookies).toEqual(['sessionToken42', 'refreshToken42'])
    expect(reply.cleared).toContain(tfa.CHALLENGE_COOKIE)
    const [, challengeId, proof] = vi.mocked(tfaService.completeChallenge).mock.calls[0]
    expect(challengeId).toBe(challenge.id)
    expect(proof).toEqual({ method: 'totp', step: expect.any(Number) })
  })

  it('takes an attempt before checking the code and says how many are left', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(4)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: '000000' }), reply as never)

    expect(tfaService.takeAttempt).toHaveBeenCalledWith(app, challenge.id)
    expect(reply.status).toBe(400)
    expect(reply.body).toMatchObject({ attemptsLeft: 4 })
    expect(tfaService.completeChallenge).not.toHaveBeenCalled()
    expect(reply.cookies).toEqual([])
  })

  it('does not even check the code when no attempt is left', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(null)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: await currentCode() }), reply as never)

    expect(reply.status).toBe(401)
    expect(reply.cleared).toContain(tfa.CHALLENGE_COOKIE)
    expect(tfaService.completeChallenge).not.toHaveBeenCalled()
  })

  it('ends the sign-in when the last attempt is wrong', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(0)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: '000000' }), reply as never)

    expect(reply.status).toBe(401)
    expect(reply.cleared).toContain(tfa.CHALLENGE_COOKIE)
  })

  it('still signs in with a right code on the last attempt', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(0)
    vi.mocked(tfaService.completeChallenge).mockResolvedValue(totpUser as never)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: await currentCode() }), reply as never)

    expect(reply.status).toBe(202)
  })

  it('counts a code the database refuses (already used) as a failure', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(3)
    vi.mocked(tfaService.completeChallenge).mockResolvedValue(null)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'totp', code: await currentCode() }), reply as never)

    expect(reply.status).toBe(400)
    expect(reply.body).toMatchObject({ attemptsLeft: 3 })
    expect(reply.cookies).toEqual([])
  })

  it('checks an email code against its bcrypt hash', async () => {
    const emailUser = { ...baseUser, twoFactorEmail: true }
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge: { ...challenge, emailCodeHash: bcrypt.hashSync('482913', 4) }, user: emailUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(4)
    vi.mocked(tfaService.completeChallenge).mockResolvedValue(emailUser as never)

    const wrong = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'email', code: '482914' }), wrong as never)
    expect(wrong.status).toBe(400)

    const right = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'email', code: '482913' }), right as never)
    expect(right.status).toBe(202)
  })

  it('refuses a method the user has not enabled', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge: { ...challenge, emailCodeHash: bcrypt.hashSync('482913', 4) }, user: totpUser } as never)
    vi.mocked(tfaService.takeAttempt).mockResolvedValue(4)
    const reply = fakeReply()
    await tfa.verify(app, withChallenge({ method: 'email', code: '482913' }), reply as never)

    expect(reply.status).toBe(400)
    expect(tfaService.completeChallenge).not.toHaveBeenCalled()
  })
})

describe('sendEmailCode', () => {
  const emailUser = { ...baseUser, twoFactorEmail: true }

  it('saves a bcrypt hash of the code before emailing it, with the time actually left', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: emailUser } as never)
    vi.mocked(tfaService.claimEmailCode).mockResolvedValue({ status: 'ok', expiresAt: new Date(Date.now() + 2 * 60_000 - 1000) })
    const reply = fakeReply()
    await tfa.sendEmailCode(app, withChallenge({ language: 'fr' }), reply as never)

    expect(reply.status).toBe(204)
    const [, to, , code, minutesLeft, language] = vi.mocked(mail.sendTwoFactorCode).mock.calls[0]
    expect(to).toBe(emailUser.email)
    expect(minutesLeft).toBe(2)
    expect(language).toBe('fr')
    const [, challengeId, codeHash, cooldownMs] = vi.mocked(tfaService.claimEmailCode).mock.calls[0]
    expect(challengeId).toBe(challenge.id)
    expect(codeHash).toMatch(/^\$2[aby]\$12\$/)
    expect(await bcrypt.compare(code, codeHash)).toBe(true)
    expect(cooldownMs).toBe(30_000)
  })

  it('sends nothing during the cooldown', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: emailUser } as never)
    vi.mocked(tfaService.claimEmailCode).mockResolvedValue({ status: 'cooldown' })
    const reply = fakeReply()
    await tfa.sendEmailCode(app, withChallenge(), reply as never)

    expect(reply.status).toBe(429)
    expect(reply.body).not.toHaveProperty('limitReached')
    expect(mail.sendTwoFactorCode).not.toHaveBeenCalled()
  })

  it('tells the page when no more codes can be sent for this sign-in', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: emailUser } as never)
    vi.mocked(tfaService.claimEmailCode).mockResolvedValue({ status: 'limit' })
    const reply = fakeReply()
    await tfa.sendEmailCode(app, withChallenge(), reply as never)

    expect(reply.status).toBe(429)
    expect(reply.body).toMatchObject({ limitReached: true })
    expect(mail.sendTwoFactorCode).not.toHaveBeenCalled()
  })

  it('answers 401 when the sign-in ended meanwhile', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: emailUser } as never)
    vi.mocked(tfaService.claimEmailCode).mockResolvedValue(null)
    const reply = fakeReply()
    await tfa.sendEmailCode(app, withChallenge(), reply as never)

    expect(reply.status).toBe(401)
    expect(mail.sendTwoFactorCode).not.toHaveBeenCalled()
  })

  it('sends nothing for an account without the email method', async () => {
    vi.mocked(tfaService.getChallenge).mockResolvedValue({ challenge, user: { ...baseUser, totpEnabled: true } } as never)
    const reply = fakeReply()
    await tfa.sendEmailCode(app, withChallenge(), reply as never)

    expect(reply.status).toBe(400)
    expect(tfaService.claimEmailCode).not.toHaveBeenCalled()
    expect(mail.sendTwoFactorCode).not.toHaveBeenCalled()
  })
})

describe('settings', () => {
  beforeEach(() => {
    vi.mocked(authService.getUserById).mockResolvedValue(baseUser as never)
  })

  it('answers 500 instead of crashing when the status cannot be read', async () => {
    vi.mocked(authService.getUserById).mockRejectedValue(new Error('database down'))
    const reply = fakeReply()
    await tfa.status(app, withSession(), reply as never)

    expect(reply.status).toBe(500)
  })

  it('refuses a session that was replaced meanwhile', async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({ ...baseUser, sessionToken: 'other' } as never)
    const reply = fakeReply()
    await tfa.totpSetup(app, withSession({ currentPassword: PASSWORD }), reply as never)

    expect(reply.status).toBe(401)
  })

  it('needs the password to start the authenticator setup', async () => {
    const reply = fakeReply()
    await tfa.totpSetup(app, withSession({ currentPassword: 'wrong' }), reply as never)

    expect(reply.status).toBe(403)
    expect(tfaService.saveTotpSecret).not.toHaveBeenCalled()
  })

  it('saves the secret and returns it with its QR link', async () => {
    vi.mocked(tfaService.saveTotpSecret).mockResolvedValue(baseUser as never)
    const reply = fakeReply()
    await tfa.totpSetup(app, withSession({ currentPassword: PASSWORD }), reply as never)

    expect(reply.status).toBe(200)
    const { secret, uri } = reply.body as { secret: string; uri: string }
    expect(uri).toContain(`secret=${secret}`)
    expect(vi.mocked(tfaService.saveTotpSecret).mock.calls[0][3]).toBe(secret)
  })

  it('turns TOTP on with a code from the app', async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({ ...baseUser, totpSecret: SECRET } as never)
    vi.mocked(tfaService.enableTotp).mockResolvedValue(baseUser as never)
    const reply = fakeReply()
    await tfa.totpConfirm(app, withSession({ code: await currentCode() }), reply as never)

    expect(reply.status).toBe(204)
    expect(tfaService.enableTotp).toHaveBeenCalledOnce()
  })

  it('refuses a wrong confirmation code', async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({ ...baseUser, totpSecret: SECRET } as never)
    const reply = fakeReply()
    await tfa.totpConfirm(app, withSession({ code: '000000' }), reply as never)

    expect(reply.status).toBe(400)
    expect(tfaService.enableTotp).not.toHaveBeenCalled()
  })

  it('emails the owner when two-factor authentication ends up off', async () => {
    vi.mocked(tfaService.disableMethod).mockResolvedValue(baseUser as never)
    const reply = fakeReply()
    await tfa.disable(app, withSession({ method: 'email', currentPassword: PASSWORD, language: 'es' }), reply as never)

    expect(reply.status).toBe(204)
    expect(mail.sendTwoFactorDisabledEmail).toHaveBeenCalledOnce()
  })

  it('sends no email while another method is still on', async () => {
    vi.mocked(tfaService.disableMethod).mockResolvedValue({ ...baseUser, totpEnabled: true } as never)
    const reply = fakeReply()
    await tfa.disable(app, withSession({ method: 'email', currentPassword: PASSWORD }), reply as never)

    expect(reply.status).toBe(204)
    expect(mail.sendTwoFactorDisabledEmail).not.toHaveBeenCalled()
  })

  it('needs the password to turn a method off', async () => {
    const reply = fakeReply()
    await tfa.disable(app, withSession({ method: 'totp', currentPassword: 'wrong' }), reply as never)

    expect(reply.status).toBe(403)
    expect(tfaService.disableMethod).not.toHaveBeenCalled()
  })
})
