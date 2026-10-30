import type { FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import type { FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from "bcrypt"
import * as forms from "../schema/auth.ts"
import * as authService from "../service/auth.ts";
import { truncate } from "node:fs/promises";

const SALT_ROUNDS = 12;
type User = Models.public_User;

// export const login = async (app: FastifyInstance, req: FastifyRequest<forms.LoginRoute>, rep: FastifyReply<forms.LoginRoute>) => {
//     try{
//         const {email, password } = req.body
//         const user = await authService.getUserByEmail(app, email)
//         if(!user)
//             return rep.code(404).send({message: "Back: User not found"})
//         if(!user.password)
//             return rep.code(204).send({message: "Back: User has 42 flag"})

//         const validation = await bcrypt.compare(password, user.password);
//         if(!validation)
//             return rep.code(401).send({message: "Back: Wrong password"})

//         const response=forms.userResponseAuth(user, user.sessionToken, forms.Messages.USER_LOGGED);
//         return rep.code(202).send(response)
//     }
//     catch(error: unknown){
//         return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
//     }
// };

export function getPayload(user: User)
{
    const payload={
        id: user.id,
        email: user.email,
        username: user.username,
        sessionToken: ""
    }
    // console.log("This is the playload SESSION_TOKEN: ", user.sessionToken)
    return payload;
}

export const login = async (app: FastifyInstance, req: FastifyRequest<forms.LoginRoute>, rep: FastifyReply<forms.LoginRoute>) => {
    try{
        const {email, password } = req.body
        const user = await authService.getUserByEmail(app, email)
        if(!user)
            return rep.code(404).send({message: "Back: User not found"})
        if(!user.password)
            return rep.code(204).send({message: "Back: User has 42 flag"})

        const validation = await bcrypt.compare(password, user.password);
        if(!validation)
            return rep.code(401).send({message: "Back: Wrong password"})

        const token= app.jwt.sign(getPayload(user))
        console.log('TOKEN:', token);
        console.log('TOKEN TYPE:', typeof token);
        console.log('TOKEN LENGTH:', token.length);
        authService.setToken(app,email,token)
        // rep.setCookie('sessionToken', token, {
        //     httpOnly: true,
        //     secure: false,
        //     sameSite: 'lax',
        //     path: '/',
        //     maxAge: 60 * 60 * 24 * 7,
        // });

        // rep.setCookie('cookieV', encodeURIComponent(token), {
        rep.setCookie('LASTtry', (token), {
        path: '/',
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7,
    });
        
        const response=forms.userResponseAuth(user, user.sessionToken, forms.Messages.USER_LOGGED);
        return rep.code(202).send(response)
    }
    catch(error: unknown){
        return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
    }
};

export const register = async (app: FastifyInstance, req: FastifyRequest<forms.RegisterRoute>, rep: FastifyReply<forms.RegisterRoute>) => {
    try{
        const {username, email, password } = req.body
        const exist= await authService.searcheUserInDb(app, email, username)
        if(exist)
            return rep.code(409).send({message: "User already exist"})

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await authService.createUser(app, username, email,passwordHash)
        const response=forms.userResponseAuth(user, user.sessionToken, forms.Messages.USER_REGISTERED);
        authService.completeRegitration(app, email)
        return rep.code(201).send(response)
    }
    catch(error: unknown){
        return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
    }
};

export const forgot_password = async (app:FastifyInstance, req: FastifyRequest<forms.forgotPasswordRoute>, rep: FastifyReply<forms.forgotPasswordRoute>) => {
    try{
        const {email} = req.body;
        const user = await authService.getUserByEmail(app, email)
        if(!user)
            return rep.code(404).send({message: "User not found"})
        
        //response for forgot password to define: 
        const response = "";
        // ctrl.changePassword after verif code ???
        if (!response)
            return(rep.code(500).send({message:"Something went wrong"}))
        return rep.code(200).send(response)
    }
    catch(error: unknown){
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR,})
    }
};