import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { type PostgresClient } from '@prisma/orm-postgres/runtime';
import type { Contract } from '../../prisma/contract';
import { db } from "../../prisma/db.ts";

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PostgresClient<Contract>
  }
}

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('prisma', db)
}

export default fp(prismaPlugin)
