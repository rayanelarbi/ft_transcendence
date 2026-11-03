import type { FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import type { FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from "bcrypt"
import * as forms from "../schema/auth.ts"
import * as authService from "../service/auth.ts";
import crypto from 'node:crypto';
import { truncate } from "node:fs/promises";
import type {AuthToken} from "../plugins/02-jwt.ts"


const SALT_ROUNDS = 12;
type User = Models.public_User;

export function getPayload(user: User)
{
    const payload={
        id: user.id,
        email: user.email,
        username: user.username,
        sessionToken: ""
    }
    return payload;
}

 async function generateTokens(app: FastifyInstance,user: User, rep: FastifyReply)
{
    const sessionToken= app.jwt.sign(getPayload(user))
    rep.setCookie('sessionToken42', sessionToken, {
            path: '/',
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            maxAge: 60 * 15,
    });

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const tokenHashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await authService.setToken(app, user.email, tokenHashed)
    rep.setCookie('refreshToken42', refreshToken, {
        path: '/auth/refresh',
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7
    });
    console.log("Session token: ", sessionToken)
    console.log("refresh token: ", refreshToken)
    return sessionToken
}

export async function refreshToken(app: FastifyInstance, req: FastifyRequest, rep:FastifyReply)
{
   try{ const refreshToken = req.cookies.refreshToken42;
        if(!refreshToken)
                return;
        const newHashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
        const user = await authService.getUserByToken(app, newHashed);
        if(!user)
            throw new Error("Error: no token found in db.");

        if (newHashed !== user.sessionToken) {
            return rep.code(401).send({message: 'Invalid refresh token'});
        }
        generateTokens(app, user, rep);
    }
    catch(exception: unknown){
        return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
    }
}

export const register = async (app: FastifyInstance, req: FastifyRequest<forms.RegisterRoute>, rep: FastifyReply<forms.RegisterRoute>) => {
    try{
        const {username, email, password } = req.body
        const exist= await authService.searcheUserInDb(app, email, username)
        if(exist)
            return rep.code(409).send({message: "User already exist"})

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await authService.createUser(app, username, email,passwordHash)
        const token=await generateTokens(app, user, rep);

        // var tmp = await authService.getUserByEmail(app, user.email)
        // if(!tmp)
        //     throw new Error("Error: internal exception error.");
        // var token = tmp.sessionToken
        // if(!token)
        //     token="NULL"

        const response=forms.userResponseAuth(user, token, forms.Messages.USER_REGISTERED);
        authService.completeRegitration(app, email)
        return rep.code(201).send(response)
    }
    catch(error: unknown){
        return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
    }
};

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

        const token=await generateTokens(app, user, rep);
        const response=forms.userResponseAuth(user, token, forms.Messages.USER_LOGGED);
        return rep.code(202).send(response)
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

// function getCookies(name: string): string | null
// {
//     const cookie = document.cookie.split(";").find((c) => c.startsWith(`${name}=`));

//     return cookie ? decodeURIComponent(cookie.split("=").slice(1).join("=")) : null;
// }

export async function checkConection(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){

    console.log("Function checkConection is called !!" );
    const token = req.headers.authorization;
    if(!token )
        return;
    // const token = getCookies("sessionToken42");
    console.log(" Token from cookies is : ", token);
    const verified = app.jwt.verify<AuthToken>(token);
    console.log(" verify value is: ", verified);
    if(!verified)
        return rep.code(401).send();
    const user= await authService.getUserById(app, verified.id);
    console.log(" user is: ", user);
    return rep.code(200).send(user);
}