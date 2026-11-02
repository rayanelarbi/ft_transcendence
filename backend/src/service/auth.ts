import { fastify, type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
type User = Models.public_User;


export async function getUserByEmail(app: FastifyInstance, email: string){
    const user = await app.prisma.orm.public.User.where({ email }).first();
    return user;
}

export async function getUserById(app: FastifyInstance, id: number){
    const user = await app.prisma.orm.public.User.where({ id }).first();
    return user;
}

export async function searcheUserInDb(app: FastifyInstance, email: string, username: string){
    const exist = await app.prisma.orm.public.User.where({ email }).first();
    if(exist)
        return exist;
    const user = await app.prisma.orm.public.User.where({ username }).first();
    return user;
}

export async function createUser(app: FastifyInstance, username: string, email: string, password: string){
    const user = await app.prisma.orm.public.User.create({ username, email, password: password })
    return user;
}

export async function changePassword(app: FastifyInstance, email: string, password: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({ password });
    return user;
}

export async function completeRegitration(app: FastifyInstance, email: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({registrationCompleted:true});
    return user;
}


export async function getUserByToken(app: FastifyInstance, token: string){
    const user = await app.prisma.orm.public.User.where({sessionToken: token }).first();
    return user;
}

export async function setToken(app: FastifyInstance, email: string, token: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({sessionToken:token});
    return user;
}
