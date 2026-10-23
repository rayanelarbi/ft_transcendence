import { type FastifyPluginAsync } from 'fastify'
import {Messages} from "./map.ts"
import type * as Map from './map.ts'
import bcrypt from "bcrypt"

const SALT_ROUNDS = 12;

const createUser: FastifyPluginAsync = async (server) => {
  server.post<Map.RegisterRoute>('/register', async (request, reply) => {
    
    try{
        const { username, email, password } = request.body
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await server.prisma.orm.public.User.create({username, email, password: passwordHash,})

        return reply.code(201).send({
        message: Messages.USER_REGISTERED,
        token: 'exemple-of-token',
        user: {
        id: user.id,
        email: email,
        username: username,
        },
    })}
    catch(error: unknown){
        return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
    }
})
}

export default createUser