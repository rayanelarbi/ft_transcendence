import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { Models } from "../../prisma/contract.d";
import bcrypt from "bcrypt"
import crypto from 'node:crypto';
import * as forms from "../schema/auth.ts"
import * as authService from "../service/auth.ts";
import { SESSION_COOKIE } from "../plugins/02-jwt.ts"
import {
    deleteIntraAvatar,
    detectAvatarExtension,
    isCustomAvatar,
    saveIntraAvatar,
} from '../service/avatar.ts'
import { updateAvatar } from '../service/users.ts'


const SALT_ROUNDS = 12;
const REFRESH_COOKIE = 'refreshToken42';
// The refresh cookie is sent to every /auth route so that /auth/logout can revoke the session.
const REFRESH_COOKIE_PATH = '/auth';
type User = Models.public_User;

const cookieOptions = {
    httpOnly: true,
    secure: 'auto',
    sameSite: 'lax',
} as const;

function hashToken(token: string)
{
    return crypto.createHash('sha256').update(token).digest('hex');
}

export function getPayload(user: User, sessionToken: string)
{
    const payload={
        id: user.id,
        email: user.email,
        username: user.username,
        sessionToken,
    }
    return payload;
}

/**
 * Starts a new session, replacing any previous one for this user.
 * The sessionToken column stores the hash of the refresh token. The JWT carries the same
 * hash, so changing the column invalidates both the refresh token and the current JWT.
 */
async function generateTokens(app: FastifyInstance, user: User, rep: FastifyReply)
{
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const tokenHashed = hashToken(refreshToken);
    await authService.setToken(app, user.email, tokenHashed);

    rep.setCookie(SESSION_COOKIE, app.jwt.sign(getPayload(user, tokenHashed)), {
        ...cookieOptions,
        path: '/',
        signed: true,
        maxAge: 60 * 15,
    });
    rep.setCookie(REFRESH_COOKIE, refreshToken, {
        ...cookieOptions,
        path: REFRESH_COOKIE_PATH,
        maxAge: 60 * 60 * 24 * 7,
    });
}

function clearTokens(rep: FastifyReply)
{
    rep.clearCookie(SESSION_COOKIE, { path: '/' });
    rep.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
}

export async function refreshToken(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply)
{
    try{
        const refreshToken = req.cookies[REFRESH_COOKIE];
        if(!refreshToken)
            return rep.code(401).send({message: 'Back: Missing refresh token'});

        const user = await authService.getUserByToken(app, hashToken(refreshToken));
        if(!user) {
            clearTokens(rep);
            return rep.code(401).send({message: 'Back: Invalid refresh token'});
        }

        await generateTokens(app, user, rep);
        return rep.code(204).send();
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR})
    }
}

export async function logout(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply)
{
    clearTokens(rep);
    try{
        const refreshToken = req.cookies[REFRESH_COOKIE];
        const user = refreshToken && await authService.getUserByToken(app, hashToken(refreshToken));
        if(user)
            await authService.setToken(app, user.email, crypto.randomUUID());
        return rep.code(204).send();
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR})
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
        await generateTokens(app, user, rep);

        const response=forms.userResponseAuth(user, forms.Messages.USER_REGISTERED);
        return rep.code(201).send(response)
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.USER_CREATION_ERROR,})
    }
};

export const login = async (app: FastifyInstance, req: FastifyRequest<forms.LoginRoute>, rep: FastifyReply<forms.LoginRoute>) => {
    try{
        const {email, password } = req.body
        const user = await authService.getUserByEmail(app, email)
        // Same answer for every failure, so that the route doesn't reveal which emails exist.
        // Accounts created through 42 have no password.
        if(!user || !user.password || !(await bcrypt.compare(password, user.password)))
            return rep.code(401).send({message: forms.Messages.INVALID_CREDENTIALS})

        await generateTokens(app, user, rep);
        const response=forms.userResponseAuth(user, forms.Messages.USER_LOGGED);
        return rep.code(202).send(response)
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR,})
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

export async function checkConection(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){
    const user = await authService.getSessionUser(app, req.user.id, req.user.sessionToken);
    if(!user)
        return rep.code(401).send({message: 'Back: Invalid session'});
    return rep.code(200).send(user);
}

export async function intraRedirect(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){
    const { CALLBACK_URL, CLIENT_ID } = app.config;
    return rep.redirect(`https://api.intra.42.fr/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURI(CALLBACK_URL)}&response_type=code`);
}

export async function intraCallback(app: FastifyInstance, req: FastifyRequest<forms.IntraCallbackRoute>, rep: FastifyReply){
    const { CALLBACK_URL, CLIENT_ID, CLIENT_SECRET, FRONTEND_URL } = app.config;

    const formData = new FormData();
    formData.append('grant_type', 'authorization_code');
    formData.append('client_id', CLIENT_ID);
    formData.append('client_secret', CLIENT_SECRET);
    formData.append('code', req.query.code);
    formData.append('redirect_uri', CALLBACK_URL);

    try{
        const tokenResponse = await fetch('https://api.intra.42.fr/oauth/token', {
            method: 'POST',
            body: formData,
        });
        if(!tokenResponse.ok)
            throw new Error(`42 token request failed (${tokenResponse.status})`);

        const tokenData = await tokenResponse.json() as forms.IntraTokenResponse;
        if(!tokenData.access_token)
            throw new Error('42 token response does not contain an access token');

        const profileResponse = await fetch('https://api.intra.42.fr/v2/me', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if(!profileResponse.ok)
            throw new Error(`42 profile request failed (${profileResponse.status})`);

        const intraUser = await profileResponse.json() as forms.IntraUserResponse;
        const user = await authService.upsertIntraUser(app, intraUser);

        if (!isCustomAvatar(user.avatar)) {
            try {
                const avatarResponse = await fetch(intraUser.image.link, {
                    headers: { Authorization: `Bearer ${tokenData.access_token}` },
                });
                if (!avatarResponse.ok)
                    throw new Error(`42 avatar request failed (${avatarResponse.status})`);

                const avatarBuffer = Buffer.from(await avatarResponse.arrayBuffer());
                const extension = detectAvatarExtension(avatarBuffer);
                if (!extension)
                    throw new Error('42 avatar response is not a supported image');

                const avatar = await saveIntraAvatar(user.id, avatarBuffer, extension);
                try {
                    await updateAvatar(app, user.id, avatar);
                }
                catch(error: unknown) {
                    await deleteIntraAvatar(avatar);
                    throw error;
                }
                await deleteIntraAvatar(user.avatar);
            }
            catch(error: unknown) {
                // A profile picture failure must not prevent the user from signing in.
                console.warn('Unable to synchronize the 42 avatar:', error);
            }
        }

        await generateTokens(app, user, rep);
        return rep.redirect(`${FRONTEND_URL}/`);
    }
    catch(error: unknown){
        console.error('42 OAuth callback failed:', error);
        return rep.code(500).send({ error: 'Authentication failed' });
    }
}
