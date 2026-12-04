import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import nodemailer, { type Transporter } from 'nodemailer'

declare module 'fastify' {
  interface FastifyInstance {
    mailer: Transporter
  }
}

const mailPlugin: FastifyPluginAsync = async (fastify) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = fastify.config
  const port = Number(SMTP_PORT)
  const secure = port === 465

  const mailer = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure,
    // A real provider (with a login) must use STARTTLS on port 587: never send the password
    // and the links in clear. Mailpit in development has no login and no TLS.
    requireTLS: Boolean(SMTP_USER) && !secure,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    // The auth forms wait for the email: fail after a few seconds instead of the default minutes
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })

  fastify.decorate('mailer', mailer)
  fastify.addHook('onClose', async () => mailer.close())
}

export default fp(mailPlugin)
