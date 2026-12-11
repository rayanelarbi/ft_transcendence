import type { FastifyInstance } from "fastify";
import { currentPresenceTime } from './presence.ts'

// Database side of two-factor authentication. The codes themselves are in totp.ts.

export const MAX_CHALLENGE_ATTEMPTS = 5;
export const MAX_EMAIL_CODES = 3;

export type TwoFactorMethod = 'totp' | 'email';

// The methods a sign-in can use for this user, empty when two-factor authentication is off
export function enabledMethods(user: { totpEnabled: boolean; twoFactorEmail: boolean }){
    const methods: TwoFactorMethod[] = [];
    if (user.totpEnabled)
        methods.push('totp');
    if (user.twoFactorEmail)
        methods.push('email');
    return methods;
}

export async function getTwoFactorStatus(app: FastifyInstance, userId: number){
    const user = await app.prisma.orm.public.User
        .where({ id: userId })
        .select('totpEnabled', 'twoFactorEmail')
        .first();
    if (!user)
        return null;
    return { totp: user.totpEnabled, email: user.twoFactorEmail };
}

//   ---=== Sign-in challenge ===---

// Only the latest challenge of a user stays usable (same lock as createResetToken in auth.ts)
export async function createChallenge(app: FastifyInstance, userId: number, tokenHash: string, expiresAt: Date){
    return app.prisma.transaction(async (tx) => {
        await tx.orm.public.User.where({ id: userId }).forNoKeyUpdate().first();
        await tx.orm.public.TwoFactorChallenge
            .where({ userId })
            .where((c) => c.usedAt.isNull())
            .updateAndCount({ usedAt: new Date() });
        return tx.orm.public.TwoFactorChallenge.create({ userId, tokenHash, expiresAt });
    });
}

// The challenge and its user, or null when it is unknown, used, expired or out of attempts
export async function getChallenge(app: FastifyInstance, tokenHash: string){
    const challenge = await app.prisma.orm.public.TwoFactorChallenge
        .where({ tokenHash })
        .where((c) => c.usedAt.isNull())
        .where((c) => c.expiresAt.gt(new Date()))
        .first();
    if (!challenge || challenge.attempts >= MAX_CHALLENGE_ATTEMPTS)
        return null;
    const user = await app.prisma.orm.public.User.where({ id: challenge.userId }).first();
    if (!user)
        return null;
    return { challenge, user };
}

// Saves the hash of a new email code; the previous one stops working
export async function setEmailCode(app: FastifyInstance, challengeId: number, codeHash: string, emailCodesSent: number){
    return app.prisma.orm.public.TwoFactorChallenge
        .where({ id: challengeId })
        .where((c) => c.usedAt.isNull())
        .update({ emailCodeHash: codeHash, emailCodeSentAt: new Date(), emailCodesSent });
}

// Counts a wrong code. Locked, so that parallel guesses cannot go over the limit.
export async function recordFailedAttempt(app: FastifyInstance, challengeId: number){
    return app.prisma.transaction(async (tx) => {
        const challenge = await tx.orm.public.TwoFactorChallenge.where({ id: challengeId }).forNoKeyUpdate().first();
        if (!challenge)
            return null;
        return tx.orm.public.TwoFactorChallenge
            .where({ id: challengeId })
            .update({ attempts: challenge.attempts + 1 });
    });
}

export type ChallengeProof =
    | { method: 'email' }
    | { method: 'totp'; step: number };

/**
 * Ends a sign-in: uses the challenge and the TOTP step, then saves the new session, all in one
 * transaction. Returns the user, or null when the challenge or the TOTP code was used meanwhile.
 */
export async function completeChallenge(app: FastifyInstance, challengeId: number, proof: ChallengeProof, sessionToken: string){
    return app.prisma.transaction(async (tx) => {
        // Everything is checked under lock before the first write: returning null commits
        const challenge = await tx.orm.public.TwoFactorChallenge
            .where({ id: challengeId })
            .where((c) => c.usedAt.isNull())
            .forNoKeyUpdate()
            .first();
        if (!challenge)
            return null;
        const user = await tx.orm.public.User.where({ id: challenge.userId }).forNoKeyUpdate().first();
        if (!user)
            return null;
        if (proof.method === 'totp' && (!user.totpEnabled || (user.totpLastStep !== null && proof.step <= user.totpLastStep)))
            return null;
        if (proof.method === 'email' && !user.twoFactorEmail)
            return null;

        await tx.orm.public.TwoFactorChallenge.where({ id: challenge.id }).update({ usedAt: new Date() });
        return tx.orm.public.User.where({ id: user.id }).update({
            sessionToken,
            lastSeenAt: currentPresenceTime(),
            ...(proof.method === 'totp' ? { totpLastStep: proof.step } : {}),
        });
    });
}

//   ---=== Settings ===---

// Saves the secret of a TOTP setup. It is only used once confirmed (enableTotp).
export async function saveTotpSecret(app: FastifyInstance, userId: number, sessionToken: string, secret: string){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken, totpEnabled: false })
        .update({ totpSecret: secret });
}

// The step of the confirmation code is saved too: that code cannot sign in afterwards
export async function enableTotp(app: FastifyInstance, userId: number, sessionToken: string, step: number){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken })
        .where((u) => u.totpSecret.isNotNull())
        .update({ totpEnabled: true, totpLastStep: step });
}

export async function setEmailTwoFactor(app: FastifyInstance, userId: number, sessionToken: string, enabled: boolean){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken })
        .update({ twoFactorEmail: enabled });
}

/**
 * Turns one method off. When none is left, the sign-ins in progress are ended:
 * two-factor authentication is fully off.
 */
export async function disableMethod(app: FastifyInstance, userId: number, sessionToken: string, method: TwoFactorMethod){
    return app.prisma.transaction(async (tx) => {
        const changes = method === 'totp'
            ? { totpEnabled: false, totpSecret: null, totpLastStep: null }
            : { twoFactorEmail: false };
        const user = await tx.orm.public.User.where({ id: userId, sessionToken }).update(changes);
        if (!user)
            return null;
        if (enabledMethods(user).length === 0) {
            await tx.orm.public.TwoFactorChallenge
                .where({ userId })
                .where((c) => c.usedAt.isNull())
                .updateAndCount({ usedAt: new Date() });
        }
        return user;
    });
}
