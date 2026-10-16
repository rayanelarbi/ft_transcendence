import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
// import { PrismaClient } from '@prisma/client'

// // TypeScript augmentation to add prisma to Fastify instance
// declare module 'fastify' {
//   interface FastifyInstance {
//     prisma: PrismaClient
//   }
// }

// const prismaPlugin: FastifyPluginAsync = async (fastify) => {
//   const prisma = new PrismaClient()

//   await prisma.$connect()

//   fastify.decorate('prisma', prisma)

//   // Graceful shutdown
//   fastify.addHook('onClose', async (instance) => {
//     await instance.prisma.$disconnect()
//   })
// }

// export default fp(prismaPlugin)

import { type PostgresClient } from '@prisma/orm-postgres/runtime';
import type { Contract } from '../../prisma/contract';
import { db } from "../../prisma/db.ts";

// TypeScript augmentation to add prisma to Fastify instance
declare module 'fastify' {
  interface FastifyInstance {
    prisma: PostgresClient<Contract>
  }
}

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('prisma', db)
}

export default fp(prismaPlugin)