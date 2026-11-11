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

  const mailer = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  })

  fastify.decorate('mailer', mailer)
  fastify.addHook('onClose', async () => mailer.close())
}

export default fp(mailPlugin)
