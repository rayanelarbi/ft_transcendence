import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import fastifyEnv from '@fastify/env'
import { resolve } from 'node:path'

import { type Static, Type } from 'typebox';

const EnvSchema = Type.Object({
  CLIENT_ID: Type.String({ minLength: 1 }),
  CLIENT_SECRET: Type.String({ minLength: 1 }),
  CALLBACK_URL: Type.String({ minLength: 1 }),
  COOKIE_SECRET: Type.String({ minLength: 1 }),
  JWT_SECRET: Type.String({ minLength: 1 }),
  POSTGRES_USER: Type.String({ minLength: 1 }),
  POSTGRES_PASSWORD: Type.String({ minLength: 1 }),
  POSTGRES_HOST: Type.String({ minLength: 1 }),
  POSTGRES_PORT: Type.String({ minLength: 1 }),
  POSTGRES_DB: Type.String({ minLength: 1 }),
  FRONTEND_URL: Type.String({ minLength: 1 }),
  // Outgoing mail. In dev, Mailpit accepts anything on port 1025.
  SMTP_HOST: Type.String({ minLength: 1 }),
  SMTP_PORT: Type.String({ minLength: 1 }),
  SMTP_USER: Type.String({ default: '' }),
  SMTP_PASS: Type.String({ default: '' }),
  MAIL_FROM: Type.String({ minLength: 1 }),
  // Comma-separated emails promoted to ADMIN when they sign in
  ADMIN_EMAILS: Type.String({ default: '' }),
});

type Env = Static<typeof EnvSchema>;

// TypeScript declaration merging so fastify.config is strictly typed
declare module 'fastify' {
  interface FastifyInstance {
    config: Env
  }
}

const envPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(fastifyEnv, {
    confKey: 'config',
    schema: EnvSchema,
    dotenv: {
      path: resolve(import.meta.dirname, '../../../.env'),
    },
  })
}

export default fp(envPlugin)
