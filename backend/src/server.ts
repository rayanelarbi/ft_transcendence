import Fastify, { type FastifyInstance } from 'fastify'
import FastifyJWT from '@fastify/jwt'
import FastifyCookie from '@fastify/cookie'
import FastifyAutoLoad from '@fastify/autoload'

import { type Static, Type } from 'typebox';
import { Value } from 'typebox/value';

import { resolve } from 'node:path'

// const EnvSchema = Type.Object({
//   CLIENT_ID: Type.String({ minLength: 1 }),
//   CLIENT_SECRET: Type.String({ minLength: 1 }),
//   COOKIE_SECRET: Type.String({ minLength: 1 }),
//   JWT_SECRET: Type.String({ minLength: 1 }),
//   POSTGRES_USER: Type.String({ minLength: 1 }),
//   POSTGRES_PASSWORD: Type.String({ minLength: 1 }),
//   POSTGRES_HOST: Type.String({ minLength: 1 }),
//   POSTGRES_PORT: Type.String({ minLength: 1 }),
//   POSTGRES_DB: Type.String({ minLength: 1 }),
// });

// type Env = Static<typeof EnvSchema>;

// if (!Value.Check(EnvSchema, process.env)) {
//   const errors = [...Value.Errors(EnvSchema, process.env)];
//   console.error('❌ Invalid or missing environment variables:');
//   for (const error of errors) {
//     console.error(` - Property '${error.instancePath}' ${error.message}`);
//   }
//   process.exit(1);
// }

// const { CLIENT_ID, CLIENT_SECRET } = process.env;
// console.log('✅ Environment variables validated successfully!');

// declare module 'fastify' {
//   interface FastifyInstance {
//     authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
//   }
// }

import path from 'node:path'
import { fileURLToPath } from 'node:url'
// ESM filename and directory resolution
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const server: FastifyInstance = Fastify()

// import { type PostgresClient } from '@prisma/orm-postgres/runtime';
// import type { Contract } from '../prisma/contract.d';

// import { db } from "../prisma/db.ts";

export class Server {

  public server: FastifyInstance;
  // public db: PostgresClient<Contract>;


  constructor(
  ) {
    this.server = Fastify();
    // this.db = db as PostgresClient<Contract>;
  }

  private async registerPlugins(): Promise<void> {
    await server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'plugins'),
    })

    await server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'routes'),
      dirNameRoutePrefix: true,
    })
  }

  public async start(): Promise<void> {
    await this.registerPlugins();

    await server.listen({ port: 3000 }, (err, address) => {
      if (err) {
        console.error(err)
        process.exit(1)
      }
      console.log(`Server listening at ${address}`)
    })
  }
}

const qsd: Server = new Server;

// server.get<{
//   Params: {
//     username: string;
//   }
// }>('/api/user/:username',
//   {
//     onRequest: [server.authenticate]
//   },
//   (req, reply) => {
//     let user = db.orm.public.User
//       .where((u) => u.login42.eq(req.params.username))
//       .first()
//     return user;
//   }
// )

// server.get('/users', async (req, res) => {
//   return (await db.orm.public.User.all());
// })

await qsd.start()

