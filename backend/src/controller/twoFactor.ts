import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import bcrypt from "bcrypt"
import crypto from 'node:crypto';
import * as forms from "../schema/auth.ts"
import * as tfaForms from "../schema/twoFactor.ts"
import * as authService from "../service/auth.ts";
import * as tfaService from "../service/twoFactor.ts";
import { generateEmailCode, generateTotpSecret, matchTotpCode, totpUri } from "../service/totp.ts";
import { sendTwoFactorCode, sendTwoFactorDisabledEmail } from "../service/mail.ts";
import { hashToken } from "../service/token.ts";
import { recordActivity } from '../service/analytics.ts'
import { cookieOptions, newSession, setSessionCookies } from "./auth.ts";
import { promoteConfiguredAdmin } from '../service/admin.ts'

export const CHALLENGE_COOKIE = 'twoFactorChallenge';
const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 min
const EMAIL_CODE_COOLDOWN_MS = 30 * 1000;
// Same cost as the passwords: a 6-digit code has only 1,000,000 values, bcrypt makes trying them slow
const EMAIL_CODE_SALT_ROUNDS = 12;
// Sent to the whole site: behind the /api proxies (Vite, nginx) and from the 42 callback alike,
// the path of the routes that read it differs
const CHALLENGE_COOKIE_PATH = '/';

function clearChallengeCookie(rep: FastifyReply)
{
    rep.clearCookie(CHALLENGE_COOKIE, { path: CHALLENGE_COOKIE_PATH });
}

/**
 * Second step of a sign-in, once the password (or 42) is checked. No session yet: the
 * challenge token goes in a cookie, and /auth/2fa/verify starts the session with a valid code.
 * Returns the methods the user can choose from.
 */
export async function startTwoFactorSignIn(app: FastifyInstance, userId: number, rep: FastifyReply)
{
    const token = crypto.randomBytes(32).toString('base64url');
    await tfaService.createChallenge(app, userId, hashToken(token), new Date(Date.now() + CHALLENGE_TTL_MS));
    rep.setCookie(CHALLENGE_COOKIE, token, {
        ...cookieOptions,
        path: CHALLENGE_COOKIE_PATH,
        maxAge: CHALLENGE_TTL_MS / 1000,
    });
}

async function currentChallenge(app: FastifyInstance, req: FastifyRequest)
{
    const token = req.cookies[CHALLENGE_COOKIE];
    if(!token)
        return null;
    return tfaService.getChallenge(app, hashToken(token));
}

// Tells the 42 sign-in page which methods to offer
export async function getChallenge(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply<tfaForms.ChallengeRoute>)
{
    const found = await currentChallenge(app, req);
    if(!found)
        return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
    return rep.code(200).send({methods: tfaService.enabledMethods(found.user)});
}

// Emails a code for the sign-in in progress; a new one replaces the previous
export async function sendEmailCode(app: FastifyInstance, req: FastifyRequest<tfaForms.SendEmailCodeRoute>, rep: FastifyReply<tfaForms.SendEmailCodeRoute>)
{
    try{
        const found = await currentChallenge(app, req);
        if(!found)
            return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
        const { challenge, user } = found;
        if(!user.twoFactorEmail)
            return rep.code(400).send({message: tfaForms.TwoFactorMessages.METHOD_OFF});

        // The send is reserved (and the code saved) before the email goes out, see claimEmailCode
        const code = generateEmailCode();
        const claim = await tfaService.claimEmailCode(app, challenge.id, await bcrypt.hash(code, EMAIL_CODE_SALT_ROUNDS), EMAIL_CODE_COOLDOWN_MS);
        if(!claim)
            return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
        if(claim.status === 'limit')
            return rep.code(429).send({message: tfaForms.TwoFactorMessages.EMAIL_LIMIT, limitReached: true});
        if(claim.status === 'cooldown')
            return rep.code(429).send({message: tfaForms.TwoFactorMessages.EMAIL_COOLDOWN});

        // The code works as long as the sign-in, which started with the password
        const minutesLeft = Math.max(1, Math.ceil((claim.expiresAt.getTime() - Date.now()) / 60_000));
        await sendTwoFactorCode(app, user.email, user.username, code, minutesLeft, req.body?.language);
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// Checks the code against the challenge; returns what completeChallenge needs, or null
async function checkCode(found: NonNullable<Awaited<ReturnType<typeof currentChallenge>>>, method: tfaForms.VerifyRoute['Body']['method'], code: string): Promise<tfaService.ChallengeProof | null>
{
    const { challenge, user } = found;
    if(method === 'totp'){
        if(!user.totpEnabled || !user.totpSecret)
            return null;
        const step = await matchTotpCode(user.totpSecret, code, user.totpLastStep);
        return step === null ? null : { method: 'totp', step };
    }
    if(!user.twoFactorEmail || !challenge.emailCodeHash || !/^\d{6}$/.test(code))
        return null;
    return await bcrypt.compare(code, challenge.emailCodeHash) ? { method: 'email' } : null;
}

export async function verify(app: FastifyInstance, req: FastifyRequest<tfaForms.VerifyRoute>, rep: FastifyReply<tfaForms.VerifyRoute>)
{
    try{
        const found = await currentChallenge(app, req);
        if(!found){
            clearChallengeCookie(rep);
            return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
        }
        // The attempt is taken before the code is checked: parallel guesses count too (see takeAttempt)
        const attemptsLeft = await tfaService.takeAttempt(app, found.challenge.id);
        if(attemptsLeft === null){
            clearChallengeCookie(rep);
            return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
        }
        const { method, code } = req.body;
        const proof = await checkCode(found, method, code);
        const session = newSession();
        const user = proof && await tfaService.completeChallenge(app, found.challenge.id, proof, session.tokenHashed);
        if(!user){
            if(attemptsLeft === 0){
                clearChallengeCookie(rep);
                return rep.code(401).send({message: tfaForms.TwoFactorMessages.CHALLENGE_INVALID});
            }
            return rep.code(400).send({message: tfaForms.TwoFactorMessages.INVALID_CODE, attemptsLeft});
        }

        clearChallengeCookie(rep);
        // Same as generateTokens: an account listed in ADMIN_EMAILS becomes ADMIN on sign-in
        await promoteConfiguredAdmin(app, user.email);
        setSessionCookies(app, user, session, rep);
        await recordActivity(app, user.id, 'logins');
        return rep.code(202).send(forms.userResponseAuth(user, forms.Messages.USER_LOGGED));
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

//   ---=== Settings ===---

// The user of a valid session, or null. The JWT alone is not enough: it stays valid after
// a logout until it expires.
async function sessionUser(app: FastifyInstance, req: FastifyRequest)
{
    const { id, sessionToken } = req.user;
    const user = await authService.getUserById(app, id);
    if(!user || user.sessionToken !== sessionToken)
        return null;
    return user;
}

async function checkPassword(user: { password: string | null }, password: string)
{
    return user.password !== null && bcrypt.compare(password, user.password);
}

export async function status(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply<tfaForms.StatusRoute>)
{
    try{
        const user = await sessionUser(app, req);
        const result = user && await tfaService.getTwoFactorStatus(app, user.id);
        if(!result)
            return rep.code(401).send({message: 'Back: Invalid session'});
        return rep.code(200).send(result);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// First step of the authenticator setup: a new secret, used once a code from the app confirms it
export async function totpSetup(app: FastifyInstance, req: FastifyRequest<tfaForms.TotpSetupRoute>, rep: FastifyReply<tfaForms.TotpSetupRoute>)
{
    try{
        const user = await sessionUser(app, req);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(!(await checkPassword(user, req.body.currentPassword)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});
        if(user.totpEnabled)
            return rep.code(409).send({message: tfaForms.TwoFactorMessages.ALREADY_ENABLED});

        const secret = generateTotpSecret();
        const saved = await tfaService.saveTotpSecret(app, user.id, user.sessionToken, secret);
        if(!saved)
            return rep.code(409).send({message: tfaForms.TwoFactorMessages.ALREADY_ENABLED});
        return rep.code(200).send({secret, uri: totpUri(secret, user.email)});
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

export async function totpConfirm(app: FastifyInstance, req: FastifyRequest<tfaForms.TotpConfirmRoute>, rep: FastifyReply<tfaForms.TotpConfirmRoute>)
{
    try{
        const user = await sessionUser(app, req);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(user.totpEnabled)
            return rep.code(409).send({message: tfaForms.TwoFactorMessages.ALREADY_ENABLED});
        if(!user.totpSecret)
            return rep.code(400).send({message: tfaForms.TwoFactorMessages.NO_TOTP_SETUP});

        const step = await matchTotpCode(user.totpSecret, req.body.code);
        if(step === null)
            return rep.code(400).send({message: tfaForms.TwoFactorMessages.INVALID_CODE});
        if(!(await tfaService.enableTotp(app, user.id, user.sessionToken, step)))
            return rep.code(401).send({message: 'Back: Invalid session'});
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

// The address is already confirmed: sign-in needs it, and every change of it is confirmed too
export async function enableEmail(app: FastifyInstance, req: FastifyRequest<tfaForms.EnableEmailRoute>, rep: FastifyReply<tfaForms.EnableEmailRoute>)
{
    try{
        const user = await sessionUser(app, req);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid session'});
        if(!(await checkPassword(user, req.body.currentPassword)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});
        if(user.twoFactorEmail)
            return rep.code(409).send({message: tfaForms.TwoFactorMessages.ALREADY_ENABLED});

        if(!(await tfaService.setEmailTwoFactor(app, user.id, user.sessionToken, true)))
            return rep.code(401).send({message: 'Back: Invalid session'});
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}

export async function disable(app: FastifyInstance, req: FastifyRequest<tfaForms.DisableRoute>, rep: FastifyReply<tfaForms.DisableRoute>)
{
    try{
        const user = await sessionUser(app, req);
        if(!user)
            return rep.code(401).send({message: 'Back: Invalid session'});
        const { method, currentPassword, language } = req.body;
        if(!(await checkPassword(user, currentPassword)))
            return rep.code(403).send({message: forms.Messages.WRONG_PASSWORD});

        const updated = await tfaService.disableMethod(app, user.id, user.sessionToken, method);
        if(!updated)
            return rep.code(401).send({message: 'Back: Invalid session'});

        // Tells the owner, in case someone else did it. Already done: a mail failure is no error.
        if(tfaService.enabledMethods(updated).length === 0){
            try{
                await sendTwoFactorDisabledEmail(app, updated.email, updated.username, `${app.config.FRONTEND_URL}/settings`, language);
            }
            catch(error: unknown){
                console.error(error);
            }
        }
        return rep.code(204).send(null);
    }
    catch(error: unknown){
        console.error(error);
        return rep.code(500).send({message: forms.Messages.INTERNAL_ERROR});
    }
}
