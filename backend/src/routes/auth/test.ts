import { type FastifyPluginAsync } from 'fastify'
import {Messages} from "./map.ts"
// import {type RegisterBody} from "./map.ts"
import type * as Map from './map.ts'


// app.post("/user", async (req, res) => {
//   const user = await prisma.user.create({
//     data: {
//       email: "test@mail.com",
//       name: "coucou"
//     }
//   });
//   return res.status(201).send(user);
// })

// const testRoutes: FastifyPluginAsync = async (server) => {
//     server.post('/login', async (request, reply) => {
//         const {email, password}= request.body
//         const user = await server.prisma.orm.public.User.create({
//             email: email,
//             username: password,
//             });
//     return reply.code(200).send({
//       message: 'POST /test ma route fonctionne !',
//     });
//   });
// };

// export interface RegisterBody {
//   username: string
//   email: string
//   password: string
// }

// export interface LoginBody {
//   email: string
//   password: string
// }


// export interface LoginResponse {
//   message: string
//   token: string
//   user: {
//     id: number
//     email: string
//     username: string
//   }
// }

// export interface ApiError {
//   error: string
// }

const createUser: FastifyPluginAsync = async (server) => {
  server.post<Map.RegisterRoute>('/register', async (request, reply) => {
    
    try{
        const { username, email, password } = request.body
        const user = await server.prisma.orm.public.User.create({username, email, password,})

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