import fastifyMultipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import type { FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { mkdir } from 'node:fs/promises'
import { UPLOAD_DIRECTORY } from '../service/avatar.ts'

const MAX_AVATAR_SIZE = 2 * 1024 * 1024

const filesPlugin: FastifyPluginAsync = async (fastify) => {
  await mkdir(UPLOAD_DIRECTORY, { recursive: true })

  await fastify.register(fastifyMultipart, {
    limits: {
      files: 1,
      fileSize: MAX_AVATAR_SIZE,
    },
  })

  await fastify.register(fastifyStatic, {
    root: UPLOAD_DIRECTORY,
    prefix: '/uploads/',
    decorateReply: false,
  })
}

export default fp(filesPlugin)
