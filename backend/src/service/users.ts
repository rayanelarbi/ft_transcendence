import type { FastifyInstance } from 'fastify'

export async function findUserByUsername(app: FastifyInstance, username: string) {
  return app.prisma.orm.public.User.where({ username }).first()
}

export async function updateUsername(app: FastifyInstance, id: number, username: string) {
  return app.prisma.orm.public.User.where({ id }).update({ username })
}

export async function updateAvatar(app: FastifyInstance, id: number, avatar: string) {
  return app.prisma.orm.public.User.where({ id }).update({ avatar })
}
