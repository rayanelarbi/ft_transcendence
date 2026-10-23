import { type FastifyPluginAsync } from 'fastify'
import {Messages} from "./map.ts"
import  * as Map from './map.ts'
import bcrypt from "bcrypt"
import * as ctrl from "../../controller/auth.ts"

const SALT_ROUNDS = 12;



//define route to register: 
const createUser: FastifyPluginAsync = async (server) => {
  server.post<Map.RegisterRoute>('/register', {schema: Map.RegisterSchema},async (request, reply) => {
    
    try{
        const { username, email, password } = request.body
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await server.prisma.orm.public.User.create({username, email, password: passwordHash,})

        const response=Map.userResponseAuth(user, user.sessionToken, Messages.USER_REGISTERED);
        ctrl.connexion(server, user)
        return reply.code(201).send(response)
    }
    catch(error: unknown){
        return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
    }
})
}

//define route to log-in:
const logUser: FastifyPluginAsync = async (server) => {
  server.post<Map.LoginRoute>('/login', {schema: Map.LoginSchema},async (request, reply) => {
    
    try{
        const {email, password } = request.body
        const user = await server.prisma.orm.public.User
            .where({ email })
            .first();
        if(!user)
        {
            return reply.code(404).send({message: "Back: User not found"})
        }
        if(!user.password)
            return reply.code(204).send({message: "Back: User has 42 flag"})

        const validation = await bcrypt.compare(password, user.password);
        if(!validation)
        {
            return reply.code(401).send({message: "Back: Wrong password"})
        }

        const response=Map.userResponseAuth(user, user.sessionToken, Messages.USER_LOGGED);
        ctrl.connexion(server, user)
        return reply.code(201).send(response)
    }
    catch(error: unknown){
        return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
    }
})
}


//import route to use them in server.ts
const authRoutes: FastifyPluginAsync = async (server) => {
    await server.register(createUser);
    await server.register(logUser);
}

export default authRoutes;
