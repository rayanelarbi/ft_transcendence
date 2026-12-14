import bcrypt from 'bcrypt'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAccount } from '../src/controller/auth.ts'
import * as authService from '../src/service/auth.ts'
import * as avatar from '../src/service/avatar.ts'
import * as chatNotify from '../src/service/chatNotify.ts'
import * as mail from '../src/service/mail.ts'

vi.mock('../src/service/auth.ts')
vi.mock('../src/service/avatar.ts')
vi.mock('../src/service/chatNotify.ts')
vi.mock('../src/service/mail.ts')

const SESSION = 'current-session-hash'
const PASSWORD = 'my-password'

const app = {
  jwt: { sign: () => 'signed-jwt' },
  config: { FRONTEND_URL: 'https://peerly.test' },
} as never

const user = {
  id: 7,
  email: 'ada@peerly.test',
  username: 'ada',
  avatar: '/uploads/avatars/ada.png',
  password: bcrypt.hashSync(PASSWORD, 4),
  sessionToken: SESSION,
}

function fakeReply() {
  const reply = {
    status: 0,
    cleared: [] as string[],
    code(status: number) {
      reply.status = status
      return reply
    },
    send() {
      return reply
    },
    clearCookie(name: string) {
      reply.cleared.push(name)
      return reply
    },
  }
  return reply
}

function deleteRequest(currentPassword: string, language?: 'en' | 'fr' | 'es') {
  return {
    user: { id: user.id, sessionToken: SESSION },
    body: { currentPassword, language },
  } as never
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(authService.getUserById).mockResolvedValue(user as never)
  vi.mocked(authService.deleteAccount).mockResolvedValue({
    user,
    sharedConversationIds: [3, 5],
  } as never)
})

describe('deleteAccount', () => {
  it('refuses a wrong password with 403 and deletes nothing', async () => {
    const reply = fakeReply()
    await deleteAccount(app, deleteRequest('wrong'), reply as never)

    expect(reply.status).toBe(403)
    expect(authService.deleteAccount).not.toHaveBeenCalled()
    expect(reply.cleared).toHaveLength(0)
  })

  it('refuses a session that was replaced meanwhile', async () => {
    vi.mocked(authService.getUserById).mockResolvedValue({
      ...user,
      sessionToken: 'other',
    } as never)
    const reply = fakeReply()
    await deleteAccount(app, deleteRequest(PASSWORD), reply as never)

    expect(reply.status).toBe(401)
    expect(authService.deleteAccount).not.toHaveBeenCalled()
  })

  it('answers 401 when the session changed between the check and the deletion', async () => {
    vi.mocked(authService.deleteAccount).mockResolvedValue(null)
    const reply = fakeReply()
    await deleteAccount(app, deleteRequest(PASSWORD), reply as never)

    expect(reply.status).toBe(401)
    expect(mail.sendAccountDeletedEmail).not.toHaveBeenCalled()
  })

  it('deletes the account, signs this device out and tells the chat', async () => {
    const reply = fakeReply()
    await deleteAccount(app, deleteRequest(PASSWORD), reply as never)

    expect(reply.status).toBe(204)
    expect(authService.deleteAccount).toHaveBeenCalledWith(app, user.id, SESSION)
    expect(reply.cleared).toEqual(['sessionToken42', 'peerlyAccessExpiresAt', 'refreshToken42'])
    expect(chatNotify.notifyAccountDeleted).toHaveBeenCalledWith(app, user.id, [3, 5])
    expect(avatar.deleteCustomAvatar).toHaveBeenCalledWith(user.avatar)
  })

  it('emails the address of the deleted account in its language', async () => {
    await deleteAccount(app, deleteRequest(PASSWORD, 'es'), fakeReply() as never)

    expect(mail.sendAccountDeletedEmail).toHaveBeenCalledWith(
      app,
      user.email,
      user.username,
      'https://peerly.test',
      'es',
    )
  })

  it('still succeeds when the avatar or the email fail', async () => {
    vi.mocked(avatar.deleteCustomAvatar).mockRejectedValue(new Error('EACCES'))
    vi.mocked(mail.sendAccountDeletedEmail).mockRejectedValue(new Error('SMTP down'))
    const reply = fakeReply()
    await deleteAccount(app, deleteRequest(PASSWORD), reply as never)

    expect(reply.status).toBe(204)
  })
})
