import { type FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import FastifyCookie from '@fastify/cookie'

const cookiePlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(FastifyCookie, {
        secret: fastify.config.COOKIE_SECRET,
        hook: 'onRequest',
    });
};

export default fp(cookiePlugin)