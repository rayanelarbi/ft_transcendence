import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { Messages } from '../schema/auth.ts'

// Accounts created through 42 must choose a password before using the app. The frontend
// sends them to /set-password; this hook also refuses the API to them until they do.
// Still allowed: reading the session and the account, and choosing the password
// (/auth/refresh and /auth/logout don't use a signed-in session).
const ALLOWED_WITHOUT_PASSWORD = new Set([
  'GET /auth/me',
  'GET /users/me',
  'POST /auth/set_password',
])

const passwordRequiredPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', async (request, reply) => {
    // request.user is only set on routes that checked the session (fastify.authenticate)
    if (
      !request.user ||
      ALLOWED_WITHOUT_PASSWORD.has(`${request.method} ${request.routeOptions.url}`)
    )
      return

    const user = await fastify.prisma.orm.public.User.where({ id: request.user.id })
      .select('password')
      .first()
    if (user && user.password === null)
      return reply.code(403).send({ message: Messages.PASSWORD_REQUIRED })
  })
}

export default fp(passwordRequiredPlugin)
