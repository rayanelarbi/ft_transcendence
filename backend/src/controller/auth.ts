import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import bcrypt from "bcrypt"
import crypto from 'node:crypto';
import * as forms from "../schema/auth.ts"
import * as authService from "../service/auth.ts";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, type AuthToken } from "../plugins/02-jwt.ts"
import {
    deleteCustomAvatar,
    deleteIntraAvatar,
    detectAvatarExtension,
    isCustomAvatar,
    saveIntraAvatar,
} from '../service/avatar.ts'
import { updateAvatar } from '../service/users.ts'
import { notifyAccountDeleted } from '../service/chatNotify.ts'
import {
    sendAccountDeletedEmail,
    sendEmailChangeConfirmation,
    sendEmailChangedAlert,
    sendEmailVerification,
    sendPasswordChangedEmail,
    sendPasswordResetEmail,
} from "../service/mail.ts";
import { hashToken } from "../service/token.ts";
import { syncIntraStats } from '../service/intraStats.ts'
import { recordActivity } from '../service/analytics.ts'
import { syncIntraHistory } from '../service/intraHistory.ts'
import { promoteConfiguredAdmin } from '../service/admin.ts'
import { isUniqueConstraintViolation } from '../service/friends.ts'


const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 min
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const EMAIL_CHANGE_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const REFRESH_COOKIE = 'refreshToken42';
const SESSION_EXPIRY_COOKIE = 'peerlyAccessExpiresAt';
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
// The refresh cookie is sent to every /auth route so that /auth/logout can revoke the session.
const REFRESH_COOKIE_PATH = '/auth';
type User = Omit<AuthToken, 'sessionToken'>;

const cookieOptions = {
    httpOnly: true,
    secure: 'auto',
    sameSite: 'lax',
} as const;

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
    const session = newSession();
    await promoteConfiguredAdmin(app, user.email);
    await authService.startSession(app, user.email, session.tokenHashed);
    setSessionCookies(app, user, session, rep);
}

function newSession()
{
    const refreshToken = crypto.randomBytes(64).toString('hex');
    return { refreshToken, tokenHashed: hashToken(refreshToken) };
}

// Sends the cookies of a session already saved in the database
function setSessionCookies(app: FastifyInstance, user: User, { refreshToken, tokenHashed }: ReturnType<typeof newSession>, rep: FastifyReply)
{
    rep.setCookie(SESSION_COOKIE, app.jwt.sign(getPayload(user, tokenHashed)), {
        ...cookieOptions,
        path: '/',
        signed: true,
        maxAge: SESSION_TTL_SECONDS,
    });
    rep.setCookie(REFRESH_COOKIE, refreshToken, {
        ...cookieOptions,
        path: REFRESH_COOKIE_PATH,
        maxAge: REFRESH_TTL_SECONDS,
    });
    // Only the expiry is readable by JavaScript. Both tokens stay HttpOnly.
    setSessionExpiry(rep, Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS);
}

function setSessionExpiry(rep: FastifyReply, expiresAt: number)
{
    rep.setCookie(SESSION_EXPIRY_COOKIE, String(expiresAt), {
        ...cookieOptions,
        httpOnly: false,
        path: '/',
        maxAge: REFRESH_TTL_SECONDS,
    });
}

// Emails a new confirmation link; the previous ones stop working
async function sendVerificationLink(app: FastifyInstance, user: { id: number; email: string; username: string }, language?: forms.Language)
{
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
    await authService.createVerificationToken(app, user.id, hashToken(token), expiresAt);

    const link = `${app.config.FRONTEND_URL}/verify-email#token=${token}`;
    await sendEmailVerification(app, user.email, user.username, link, language);
}

function clearTokens(rep: FastifyReply)
{
    rep.clearCookie(SESSION_COOKIE, { path: '/' });
    rep.clearCookie(SESSION_EXPIRY_COOKIE, { path: '/' });
    rep.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
}

export async function refreshToken(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply)
{
    try{
        const refreshToken = req.cookies[REFRESH_COOKIE];
        if(!refreshToken)
            return rep.code(401).send({message: 'Back: Missing refresh token'});

        const session = newSession();
        const user = await authService.rotateRefreshToken(app, hashToken(refreshToken), session.tokenHashed);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid refresh token'});

        setSessionCookies(app, user, session, rep);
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
            await authService.revokeSession(app, user.email, crypto.randomUUID());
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
            return rep.code(200).send({ status: 'user_exists' })

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const user = await authService.createUser(app, username, email,passwordHash)
        // No session yet: the user signs in by clicking the link in the confirmation email.
        // If sending fails, the account is still saved and the "send again" button can retry.
        try {
            await sendVerificationLink(app, user, req.body.language);
        }
        catch (error: unknown) {
            console.error('Confirmation email not sent:', error);
        }

        const response=forms.userResponseAuth(user, forms.Messages.USER_REGISTERED);
        return rep.code(201).send(response)
    }
    catch(error: unknown){
        if (isUniqueConstraintViolation(error))
            return rep.code(200).send({ status: 'user_exists' })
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
            return rep.code(200).send({ status: "invalid_credentials" })
        // Checked after the password, so that this answer reveals nothing to someone without it
        if(!user.emailVerified)
            return rep.code(200).send({ status: "email_not_verified" })

        await generateTokens(app, user, rep);
        await recordActivity(app, user.id, 'logins');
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
        const {email, language} = req.body;
        const user = await authService.getUserByEmail(app, email)
        if(!user)
            return rep.code(200).send({status: 'unknown'})
        if(!user.password)
            return rep.code(200).send({status: 'intra'})
        
        // The link carries the raw token, the database only its hash
        const token = crypto.randomBytes(32).toString('base64url');
        const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
        await authService.createResetToken(app, user.id, hashToken(token), expiresAt)

        const link = `${app.config.FRONTEND_URL}/reset-password#token=${token}`;
        await sendPasswordResetEmail(app, user.email, link, language)
        return rep.code(200).send({status: 'sent'})
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR,})
    }
};

export const reset_password = async (app:FastifyInstance, req: FastifyRequest<forms.ResetPasswordRoute>, rep: FastifyReply<forms.ResetPasswordRoute>) => {
    try{
        const {token, password} = req.body;
        // Hashed before the token is used, so that nothing can fail between the two writes
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const done = await authService.resetPasswordWithToken(app, hashToken(token), passwordHash, crypto.randomUUID())
        if(!done)
            return rep.code(400).send({message: forms.Messages.RESET_TOKEN_INVALID})
        return rep.code(204).send(null)
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR,})
    }
};

// Target of the link in the confirmation email: confirms the address and signs the user in
export async function verifyEmail(app: FastifyInstance, req: FastifyRequest<forms.VerifyEmailRoute>, rep: FastifyReply<forms.VerifyEmailRoute>){
    try{
        // The session is saved with the confirmation; its cookies are sent once both are committed
        const session = newSession();
        const user = await authService.verifyEmailWithToken(app, hashToken(req.body.token), session.tokenHashed);
        if(!user)
            return rep.code(400).send({message: forms.Messages.VERIFICATION_TOKEN_INVALID});
        setSessionCookies(app, user, session, rep);
        await recordActivity(app, user.id, 'logins');
        return rep.code(200).send(forms.userResponseAuth(user, forms.Messages.USER_LOGGED));
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

export async function resendVerification(app: FastifyInstance, req: FastifyRequest<forms.ResendVerificationRoute>, rep: FastifyReply<forms.ResendVerificationRoute>){
    try{
        const {email, language} = req.body;
        const user = await authService.getUserByEmail(app, email);
        if(user && !user.emailVerified)
            await sendVerificationLink(app, user, language);
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Accounts created through 42 have no password: they choose one before using the app,
// so that they can still sign in with email and password if the 42 API is down
export async function setPassword(app: FastifyInstance, req: FastifyRequest<forms.SetPasswordRoute>, rep: FastifyReply<forms.SetPasswordRoute>){
    try{
        // The JWT alone is not enough: it stays valid after a logout until it expires
        const { id, sessionToken } = req.user;
        const sessionUser = await authService.getSessionUser(app, id, sessionToken);
        if(!sessionUser)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(sessionUser.hasPassword)
            return rep.code(409).send({message: forms.Messages.PASSWORD_ALREADY_SET});

        const passwordHash = await bcrypt.hash(req.body.password, SALT_ROUNDS);
        const user = await authService.setInitialPassword(app, id, sessionToken, passwordHash);
        if(!user)
            return rep.code(409).send({message: forms.Messages.PASSWORD_ALREADY_SET});
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Changes the password from the settings page. The new session signs every other device
// out; this one gets its cookies.
export async function changePassword(app: FastifyInstance, req: FastifyRequest<forms.ChangePasswordRoute>, rep: FastifyReply<forms.ChangePasswordRoute>){
    try{
        const { id, sessionToken } = req.user;
        const { currentPassword, newPassword, language } = req.body;
        const user = await authService.getUserById(app, id);
        if(!user || user.sessionToken !== sessionToken)
            return rep.code(401).send({message: 'Back: Invalid session'});
        // An account without a password sets its first one on /set-password
        if(!user.password || !(await bcrypt.compare(currentPassword, user.password)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});

        const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
        const session = newSession();
        const updated = await authService.updatePasswordAndSession(app, id, sessionToken, passwordHash, session.tokenHashed);
        if(!updated)
            return rep.code(401).send({message: 'Back: Invalid session'});
        setSessionCookies(app, updated, session, rep);

        // The password is changed: a mail failure must not report an error
        try{
            await sendPasswordChangedEmail(app, updated.email, `${app.config.FRONTEND_URL}/forgot-password`, language);
        }
        catch(error: unknown){
            console.error(error);
        }
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Signs every other device out: their JWT and refresh token carry the old sessionToken
export async function logoutOtherSessions(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){
    try{
        const { id, sessionToken } = req.user;
        const session = newSession();
        const user = await authService.replaceSession(app, id, sessionToken, session.tokenHashed);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid session'});
        setSessionCookies(app, user, session, rep);
        return rep.code(204).send();
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Starts a change of address: the link goes to the new one, and the address only changes
// once it is opened (see confirmEmailChange)
export async function changeEmail(app: FastifyInstance, req: FastifyRequest<forms.ChangeEmailRoute>, rep: FastifyReply<forms.ChangeEmailRoute>){
    try{
        const { id, sessionToken } = req.user;
        const { newEmail, currentPassword, language } = req.body;
        const user = await authService.getUserById(app, id);
        if(!user || user.sessionToken !== sessionToken)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(!user.password || !(await bcrypt.compare(currentPassword, user.password)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});
        if(newEmail === user.email)
            return rep.code(400).send({message: forms.Messages.SAME_EMAIL});
        if(await authService.getUserByEmail(app, newEmail))
            return rep.code(409).send({message: forms.Messages.EMAIL_TAKEN});

        // The link carries the raw token, the database only its hash
        const token = crypto.randomBytes(32).toString('base64url');
        const expiresAt = new Date(Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS);
        await authService.createEmailChangeToken(app, user.id, newEmail, hashToken(token), expiresAt);

        const link = `${app.config.FRONTEND_URL}/confirm-email#token=${token}`;
        await sendEmailChangeConfirmation(app, newEmail, user.username, link, language);
        return rep.code(202).send({message: 'Back: Confirmation link sent.'});
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Target of the link sent to the new address. Needs no session: the mail may be opened
// on another device. The sessions stay as they are.
export async function confirmEmailChange(app: FastifyInstance, req: FastifyRequest<forms.ConfirmEmailChangeRoute>, rep: FastifyReply<forms.ConfirmEmailChangeRoute>){
    try{
        const { token, language } = req.body;
        let result;
        try{
            result = await authService.confirmEmailChangeWithToken(app, hashToken(token));
        }
        catch(error: unknown){
            // Another account took the address after the link was sent
            if(authService.isUniqueViolation(error))
                return rep.code(409).send({message: forms.Messages.EMAIL_TAKEN});
            throw error;
        }
        if(!result)
            return rep.code(400).send({message: forms.Messages.EMAIL_CHANGE_TOKEN_INVALID});

        // Tells the previous address, in case someone else made the change
        try{
            await sendEmailChangedAlert(app, result.previousEmail, result.user.email, app.config.FRONTEND_URL, language);
        }
        catch(error: unknown){
            console.error(error);
        }
        return rep.code(200).send({email: result.user.email});
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Deletes the account after checking the password. Signs this device out (cookies) and
// the others (the user is gone, so their session checks fail).
export async function deleteAccount(app: FastifyInstance, req: FastifyRequest<forms.DeleteAccountRoute>, rep: FastifyReply<forms.DeleteAccountRoute>){
    try{
        const { id, sessionToken } = req.user;
        const { currentPassword, language } = req.body;
        const user = await authService.getUserById(app, id);
        if(!user || user.sessionToken !== sessionToken)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(!user.password || !(await bcrypt.compare(currentPassword, user.password)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});

        const result = await authService.deleteAccount(app, id, sessionToken);
        if(!result)
            return rep.code(401).send({message: 'Back: Invalid session'});
        clearTokens(rep);

        // The account is gone: what follows must not report an error
        await cleanUpDeletedAccount(app, id, result);
        try{
            await sendAccountDeletedEmail(app, result.user.email, result.user.username, app.config.FRONTEND_URL, language);
        }
        catch(error: unknown){
            console.error(error);
        }
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

type DeletedAccount = NonNullable<Awaited<ReturnType<typeof authService.deleteAccount>>>;

// After the deletion: tells the other chat members and removes the avatar files.
// Also used when an admin deletes an account.
export async function cleanUpDeletedAccount(app: FastifyInstance, userId: number, result: DeletedAccount){
    await notifyAccountDeleted(app, userId, result.sharedConversationIds);
    try{
        await deleteCustomAvatar(result.user.avatar);
        await deleteIntraAvatar(result.user.avatar);
    }
    catch(error: unknown){
        console.error(error);
    }
}

// Session check of the frontend router. Always 200, so that a visitor without a
// session leaves no failed request in the browser console:
//   { user }                     signed in (same user as GET /users/me)
//   { user: null, canRefresh }   no valid session token; canRefresh tells whether the
//                                refresh cookie still matches a session. The frontend then
//                                calls /auth/refresh itself, so the refresh token is only
//                                ever rotated there (rotating here too would race with it).
export async function getSession(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){
    rep.header("Cache-Control", "no-store");
    try{
        const token = await req.jwtVerify<AuthToken & { exp: number }>().catch(() => null);
        const user = token && await authService.getSessionUser(app, token.id, token.sessionToken);
        if(user && token) {
            if (!req.cookies[SESSION_EXPIRY_COOKIE] && Number.isFinite(token.exp))
                setSessionExpiry(rep, token.exp);
            return rep.code(200).send({ user });
        }

        const refreshToken = req.cookies[REFRESH_COOKIE];
        const canRefresh = Boolean(refreshToken && await authService.getUserByToken(app, hashToken(refreshToken)));
        return rep.code(200).send({ user: null, canRefresh });
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR})
    }
}

const INTRA_STATE_COOKIE = 'intraState42';
const INTRA_STATE_PATH = '/auth/intra';

export async function intraRedirect(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply){
    const { CALLBACK_URL, CLIENT_ID } = app.config;
    // CSRF protection for the OAuth flow: the callback must carry back the same value.
    const state = crypto.randomBytes(32).toString('base64url');
    rep.setCookie(INTRA_STATE_COOKIE, state, {
        ...cookieOptions,
        path: INTRA_STATE_PATH,
        signed: true,
        maxAge: 10 * 60,
    });
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: CALLBACK_URL,
        response_type: 'code',
        state,
    });
    return rep.redirect(`https://api.intra.42.fr/oauth/authorize?${params.toString()}`);
}

function readIntraState(req: FastifyRequest): string | null {
    const raw = req.cookies[INTRA_STATE_COOKIE];
    if (!raw)
        return null;
    const unsigned = req.unsignCookie(raw);
    return unsigned.valid ? unsigned.value : null;
}

export async function intraCallback(app: FastifyInstance, req: FastifyRequest<forms.IntraCallbackRoute>, rep: FastifyReply){
    const { CALLBACK_URL, CLIENT_ID, CLIENT_SECRET, FRONTEND_URL } = app.config;
    const failureUrl = `${FRONTEND_URL}/login?error=intra`;

    const expectedState = readIntraState(req);
    rep.clearCookie(INTRA_STATE_COOKIE, { path: INTRA_STATE_PATH });
    // `error` is set when the user denies access on the 42 consent page.
    if (req.query.error || !req.query.code || !expectedState || req.query.state !== expectedState)
        return rep.redirect(failureUrl);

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
        if(!user)
            throw new Error('42 user could not be saved');

        await syncIntraStats(app, user.id, intraUser);
        // no need to wait for this one
        void syncIntraHistory(app, user.id, intraUser.id, tokenData.access_token);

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
        await recordActivity(app, user.id, 'logins');
        return rep.redirect(`${FRONTEND_URL}/`);
    }
    catch(error: unknown){
        console.error('42 OAuth callback failed:', error);
        return rep.redirect(failureUrl);
    }
}
