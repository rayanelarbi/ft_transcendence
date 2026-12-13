import { describe, expect, it, vi } from 'vitest'
import * as mail from '../src/service/mail.ts'
import { sendPasswordChangedEmail } from '../src/service/mail.ts'

function fakeApp() {
  const sendMail = vi.fn().mockResolvedValue(undefined)
  return {
    app: { mailer: { sendMail }, config: { MAIL_FROM: 'Peerly <noreply@peerly.test>' } } as never,
    sendMail,
  }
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
    await sendPasswordChangedEmail(
      app,
      'ada@peerly.test',
      'https://peerly.test/forgot-password',
      'es',
    )

    expect(sendMail.mock.calls[0][0].subject).toBe('Se ha cambiado tu contraseña de Peerly')
  })
})

describe('email change emails', () => {
  it('sends the confirmation link to the new address', async () => {
    const { app, sendMail } = fakeApp()
    await mail.sendEmailChangeConfirmation(
      app,
      'new@peerly.test',
      'ada',
      'https://peerly.test/confirm-email#token=abc',
    )

    const message = sendMail.mock.calls[0][0]
    expect(message.to).toBe('new@peerly.test')
    expect(message.text).toContain('Hi ada,')
    expect(message.text).toContain('https://peerly.test/confirm-email#token=abc')
  })

  it('names the new address in the alert to the previous one', async () => {
    const { app, sendMail } = fakeApp()
    await mail.sendEmailChangedAlert(
      app,
      'ada@peerly.test',
      'new@peerly.test',
      'https://peerly.test',
      'fr',
    )

    const message = sendMail.mock.calls[0][0]
    expect(message.to).toBe('ada@peerly.test')
    expect(message.subject).toBe('Votre adresse e-mail Peerly a été modifiée')
    expect(message.text).toContain('new@peerly.test')
  })
})

describe('sendAccountDeletedEmail', () => {
  it('says goodbye in the language of the account', async () => {
    const { app, sendMail } = fakeApp()
    await mail.sendAccountDeletedEmail(app, 'ada@peerly.test', 'ada', 'https://peerly.test', 'fr')

    const message = sendMail.mock.calls[0][0]
    expect(message.to).toBe('ada@peerly.test')
    expect(message.subject).toBe('Votre compte Peerly a été supprimé')
    expect(message.text).toContain('Bonjour ada,')
  })
})
