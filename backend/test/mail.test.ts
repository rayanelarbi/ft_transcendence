import { describe, expect, it, vi } from 'vitest'
import { sendPasswordChangedEmail } from '../src/service/mail.ts'

function fakeApp() {
  const sendMail = vi.fn().mockResolvedValue(undefined)
  return { app: { mailer: { sendMail }, config: { MAIL_FROM: 'Peerly <noreply@peerly.test>' } } as never, sendMail }
}

describe('sendPasswordChangedEmail', () => {
  it('sends the alert to the account with a link to reset the password', async () => {
    const { app, sendMail } = fakeApp()
    await sendPasswordChangedEmail(app, 'ada@peerly.test', 'https://peerly.test/forgot-password')

    const message = sendMail.mock.calls[0][0]
    expect(message.to).toBe('ada@peerly.test')
    expect(message.subject).toBe('Your Peerly password was changed')
    expect(message.text).toContain('https://peerly.test/forgot-password')
  })

  it('writes in the language of the account', async () => {
    const { app, sendMail } = fakeApp()
    await sendPasswordChangedEmail(app, 'ada@peerly.test', 'https://peerly.test/forgot-password', 'es')

    expect(sendMail.mock.calls[0][0].subject).toBe('Se ha cambiado tu contraseña de Peerly')
  })
})
