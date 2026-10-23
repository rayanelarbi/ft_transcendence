import { type FastifyPluginAsync } from 'fastify'
import {Messages} from "./map.ts"
import  * as Map from './map.ts'
import bcrypt from "bcrypt"

const SALT_ROUNDS = 12;

// const createUser: FastifyPluginAsync = async (server) => {
//   server.post<Map.RegisterRoute>('/register', {schema: Map.RegisterSchema},async (request, reply) => {
    
//     try{
//         const { username, email, password } = request.body
//         const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
//         const user = await server.prisma.orm.public.User.create({username, email, password: passwordHash,})

//         return reply.code(201).send({
//         message: Messages.USER_REGISTERED,
//         token: 'exemple-of-token-here',
//         user: {
//         id: user.id,
//         email: email,
//         username: username,
//         },
//     })}
//     catch(error: unknown){
//         return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
//     }
// })
// }

const createUser: FastifyPluginAsync = async (server) => {
  server.post<Map.RegisterRoute>('/register', {schema: Map.RegisterSchema},async (request, reply) => {
    
    try{
        const { username, email, password } = request.body
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await server.prisma.orm.public.User.create({username, email, password: passwordHash,})

        const response=Map.userResponseAuth(user, user.sessionToken, Messages.USER_REGISTERED);
        return reply.code(201).send(response)
    }
    catch(error: unknown){
        return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
    }
})
}


// const login: FastifyPluginAsync = async (server) => {
//   server.post<Map.LoginRoute>('/login', async (request, reply) => {
//     try{
//         const {email, password } = request.body
//         const user = await server.prisma.orm.public.User
//         .where({ email })
//         .first();

//         if (!user) {
//         return reply.code(500).send({
//             message: "Identifiants invalides",
//         });
//         }

//         const isValid = await bcrypt.compare(password, user.password);
    
//         if (!isValid) {
//         return reply.code(401).send({
//             error: "Identifiants invalides",
//         });
//         }

//         return reply.code(201).send({
//         message: Messages.USER_REGISTERED,
//         token: 'exemple-of-token',
//         user: {
//         id: user.id,
//         email: email,
//         username: username,
//         },
//     })}
//     catch(error: unknown){
//         return reply.code(500).send({message: Messages.USER_CREATION_ERROR,})
//     }
//   })
// }

export default createUser