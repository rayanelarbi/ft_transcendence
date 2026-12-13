import { type FastifyPluginAsync, type FastifyReply } from 'fastify'
import { cleanUpDeletedAccount } from '../../controller/auth.ts'
import * as forms from '../../schema/admin.ts'
import { listUsers, revokeUserSession, setUserRole, updateUser } from '../../service/admin.ts'
import { deleteAccount } from '../../service/auth.ts'

// An admin acts on other accounts only: their own role and session are managed in
// Settings. This also guarantees there is always at least one admin left.
function refuseSelf(actorId: number, userId: number, reply: FastifyReply) {
  if (actorId !== userId) return false
  reply.code(400).send({ error: 'An admin cannot do this to their own account' })
  return true
}

// /admin/*: every route needs a session with the ADMIN role
const adminRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.requireAdmin)

  // Used by nginx (auth_request) to let only admins reach /portainer/
  app.get('/check', async (_request, reply) => reply.code(204).send())

  app.get<forms.ListUsersRoute>('/users', { schema: forms.ListUsersSchema }, async (request) => {
    const { q = '', page, limit } = request.query
    return listUsers(app, q, page, limit)
  })

  app.patch<forms.UpdateUserRoute>(
    '/users/:userId',
    { schema: forms.UpdateUserSchema },
    async (request, reply) => {
      const { userId } = request.params
      if (refuseSelf(request.user.id, userId, reply)) return
      const result = await updateUser(app, userId, request.body)
      if (result.ok) return result.user
      if (result.reason === 'not_found') return reply.code(404).send({ error: 'User not found' })
      return reply.code(200).send({ status: 'username_taken' })
    },
  )

  app.patch<forms.SetRoleRoute>(
    '/users/:userId/role',
    { schema: forms.SetRoleSchema },
    async (request, reply) => {
      const { userId } = request.params
      if (refuseSelf(request.user.id, userId, reply)) return
      const user = await setUserRole(app, userId, request.body.role)
      if (!user) return reply.code(404).send({ error: 'User not found' })
      return { id: user.id, role: user.role }
    },
  )

  app.post<forms.UserIdRoute>(
    '/users/:userId/revoke',
    { schema: forms.UserIdSchema },
    async (request, reply) => {
      const { userId } = request.params
      if (refuseSelf(request.user.id, userId, reply)) return
      const user = await revokeUserSession(app, userId)
      if (!user) return reply.code(404).send({ error: 'User not found' })
      return { id: user.id }
    },
  )

  app.delete<forms.UserIdRoute>(
    '/users/:userId',
    { schema: forms.UserIdSchema },
    async (request, reply) => {
      const { userId } = request.params
      if (refuseSelf(request.user.id, userId, reply)) return
      const result = await deleteAccount(app, userId)
      if (!result) return reply.code(404).send({ error: 'User not found' })
      await cleanUpDeletedAccount(app, userId, result)
      return { id: userId }
    },
  )
}

export default adminRoutes
