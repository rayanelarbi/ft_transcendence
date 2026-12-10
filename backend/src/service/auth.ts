import { fastify, type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import type { IntraUserResponse } from "../schema/auth.ts";
import { currentPresenceTime } from './presence.ts'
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
    // The address stays unconfirmed until the user clicks the link of the confirmation email
    const user = await app.prisma.orm.public.User.create({ username, email, password, registrationCompleted: true, emailVerified: false })
    return user;
}

export async function changePassword(app: FastifyInstance, email: string, password: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({ password });
    return user;
}

// hasPassword tells the frontend to ask a 42 account for a password; the hash itself never leaves
export async function getSessionUser(app: FastifyInstance, id: number, sessionToken: string){
    const user = await app.prisma.orm.public.User
        .where({ id, sessionToken })
        .select('id', 'id42', 'login42', 'email', 'avatar', 'firstName', 'lastName', 'username', 'registrationCompleted', 'role', 'password')
        .first();
    if (!user)
        return null;
    const { password, ...publicFields } = user;
    return { ...publicFields, hasPassword: password !== null };
}

const DEFAULT_AVATAR = '/assets/images/default_avatar.png';

// A picture chosen in Peerly is kept; the default one or a 42 photo follows the 42 profile
export function syncedAvatar(current: string, intraAvatar: string){
    return current === DEFAULT_AVATAR || current.startsWith('https://cdn.intra.42.fr/') ? intraAvatar : current;
}

/**
 * Returns the account a 42 login signs into: the one already linked to this 42 login,
 * else the Peerly account with the same email (linked now), else a new 42-only account.
 * (An upsert on login42 failed when the email already belonged to an email/password account.)
 * An existing account keeps its username and email: 42 only sets them at creation.
 * It also keeps its password, unless its email was never confirmed (see below).
 */
export async function upsertIntraUser(app: FastifyInstance, intraUser: IntraUserResponse){
    const existing = await linkIntraUser(app, intraUser);
    if (existing)
        return existing;

    // A new 42 account has no password: the frontend asks for one on /set-password
    try {
        return await app.prisma.orm.public.User.create({
            id42: intraUser.id,
            firstName: intraUser.first_name,
            lastName: intraUser.last_name,
            avatar: intraUser.image.link,
            login42: intraUser.login,
            email: intraUser.email,
            username: intraUser.login,
            registrationCompleted: true,
        });
    }
    catch (error: unknown) {
        // Two first logins at the same time (double click): the other one created the account
        if (!isUniqueViolation(error))
            throw error;
        return linkIntraUser(app, intraUser);
    }
}

// Postgres unique violation (SQLSTATE 23505), possibly wrapped by the ORM
export function isUniqueViolation(error: unknown){
    for (let e: unknown = error; e instanceof Error; e = e.cause)
        if ((e as { sqlState?: string }).sqlState === '23505')
            return true;
    return false;
}

// Updates and returns the existing account of this 42 user, or null when there is none
async function linkIntraUser(app: FastifyInstance, intraUser: IntraUserResponse){
    const users = app.prisma.orm.public.User;
    const intraFields = { id42: intraUser.id, firstName: intraUser.first_name, lastName: intraUser.last_name };

    const linked = await users.where({ login42: intraUser.login }).first();
    if (linked)
        return users.where({ id: linked.id }).update({
            ...intraFields,
            avatar: syncedAvatar(linked.avatar, intraUser.image.link),
            registrationCompleted: true,
        });

    const sameEmail = await users.where({ email: intraUser.email }).first();
    if (sameEmail)
        return users.where({ id: sameEmail.id }).update({
            ...intraFields,
            avatar: syncedAvatar(sameEmail.avatar, intraUser.image.link),
            login42: intraUser.login,
            registrationCompleted: true,
            // 42 vouches for this address. If the account never confirmed it, its password may
            // have been chosen by someone else who signed up with this email first: drop it,
            // and the owner sets their own on /set-password.
            ...(sameEmail.emailVerified ? {} : { password: null, emailVerified: true }),
        });

    return null;
}

export async function getUserByToken(app: FastifyInstance, token: string){
    const user = await app.prisma.orm.public.User.where({sessionToken: token }).first();
    return user;
}

export async function startSession(app: FastifyInstance, email: string, token: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({
        sessionToken: token,
        lastSeenAt: currentPresenceTime(),
    });
    return user;
}

export async function revokeSession(app: FastifyInstance, email: string, token: string){
    const user = await app.prisma.orm.public.User.where({ email }).update({
        sessionToken: token,
        lastSeenAt: null,
    });
    return user;
}

// Sets the password of an account created through 42. Returns null when the account
// already has one, so that this route can never overwrite a password, or when the session
// was closed meanwhile.
export async function setInitialPassword(app: FastifyInstance, userId: number, sessionToken: string, password: string){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken })
        .where((u) => u.password.isNull())
        .update({ password });
}

// Replaces the session only if it is still the one the request was made with: another device
// may have changed it meanwhile. Returns null in that case.
export async function replaceSession(app: FastifyInstance, userId: number, currentSessionToken: string, sessionToken: string){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken: currentSessionToken })
        .update({ sessionToken });
}

// New password and new session in one write, under the same condition as replaceSession
export async function updatePasswordAndSession(app: FastifyInstance, userId: number, currentSessionToken: string, password: string, sessionToken: string){
    return app.prisma.orm.public.User
        .where({ id: userId, sessionToken: currentSessionToken })
        .update({ password, sessionToken });
}

//////// Password reset ////////

// Only the latest link stays valid. The user row stays locked until the new link is saved,
// so that two requests at the same time cannot both leave a valid link.
export async function createResetToken(app: FastifyInstance, userId: number, tokenHash: string, expiresAt: Date){
    return app.prisma.transaction(async (tx) => {
        await tx.orm.public.User.where({ id: userId }).forNoKeyUpdate().first();
        await tx.orm.public.PasswordResetToken
            .where({ userId })
            .where((t) => t.usedAt.isNull())
            .updateAndCount({ usedAt: new Date() });
        return tx.orm.public.PasswordResetToken.create({ userId, tokenHash, expiresAt });
    });
}

/**
 * Uses a reset link: marks the token used and saves the new password in one transaction,
 * so that a failed write leaves the link usable. Returns false when the token is unknown,
 * used or expired.
 * A new sessionToken signs the user out everywhere. The link was opened from the mailbox,
 * which also confirms the address.
 */
export async function resetPasswordWithToken(app: FastifyInstance, tokenHash: string, password: string, sessionToken: string){
    return app.prisma.transaction(async (tx) => {
        const now = new Date();
        const token = await tx.orm.public.PasswordResetToken
            .where({ tokenHash })
            .where((t) => t.usedAt.isNull())
            .where((t) => t.expiresAt.gt(now))
            .update({ usedAt: now });
        if (!token)
            return false;
        await tx.orm.public.User.where({ id: token.userId }).update({ password, sessionToken, emailVerified: true });
        return true;
    });
}

//////// Email confirmation ////////

// Only the latest link stays valid (same lock as createResetToken)
export async function createVerificationToken(app: FastifyInstance, userId: number, tokenHash: string, expiresAt: Date){
    return app.prisma.transaction(async (tx) => {
        await tx.orm.public.User.where({ id: userId }).forNoKeyUpdate().first();
        await tx.orm.public.EmailVerificationToken
            .where({ userId })
            .where((t) => t.usedAt.isNull())
            .updateAndCount({ usedAt: new Date() });
        return tx.orm.public.EmailVerificationToken.create({ userId, tokenHash, expiresAt });
    });
}

/**
 * Uses a confirmation link: marks the token used, confirms the address and saves the new
 * session in one transaction. Returns the user, or null when the token is unknown, used or
 * expired, or when the address is already confirmed: a password reset or a 42 login may have
 * confirmed it since, and the old link must not sign anyone in.
 */
export async function verifyEmailWithToken(app: FastifyInstance, tokenHash: string, sessionToken: string){
    return app.prisma.transaction(async (tx) => {
        const now = new Date();
        const token = await tx.orm.public.EmailVerificationToken
            .where({ tokenHash })
            .where((t) => t.usedAt.isNull())
            .where((t) => t.expiresAt.gt(now))
            .update({ usedAt: now });
        if (!token)
            return null;
        return tx.orm.public.User
            .where({ id: token.userId, emailVerified: false })
            .update({ emailVerified: true, sessionToken });
    });
}

//////// Email change ////////

// Only the latest link stays valid (same lock as createResetToken)
export async function createEmailChangeToken(app: FastifyInstance, userId: number, newEmail: string, tokenHash: string, expiresAt: Date){
    return app.prisma.transaction(async (tx) => {
        await tx.orm.public.User.where({ id: userId }).forNoKeyUpdate().first();
        await tx.orm.public.EmailChangeToken
            .where({ userId })
            .where((t) => t.usedAt.isNull())
            .updateAndCount({ usedAt: new Date() });
        return tx.orm.public.EmailChangeToken.create({ userId, newEmail, tokenHash, expiresAt });
    });
}

/**
 * Uses a link of the email change: marks the token used and saves the new address in one
 * transaction. The link was opened from the new mailbox, which confirms it.
 * Returns the previous and new addresses, or null when the token is unknown, used or expired.
 * Throws a unique violation (see isUniqueViolation) when another account took the address
 * since: the token then stays usable, the transaction being rolled back.
 */
export async function confirmEmailChangeWithToken(app: FastifyInstance, tokenHash: string){
    return app.prisma.transaction(async (tx) => {
        const now = new Date();
        const token = await tx.orm.public.EmailChangeToken
            .where({ tokenHash })
            .where((t) => t.usedAt.isNull())
            .where((t) => t.expiresAt.gt(now))
            .update({ usedAt: now });
        if (!token)
            return null;
        const previous = await tx.orm.public.User.where({ id: token.userId }).forNoKeyUpdate().first();
        if (!previous)
            return null;
        const user = await tx.orm.public.User
            .where({ id: token.userId })
            .update({ email: token.newEmail, emailVerified: true });
        if (!user)
            return null;
        return { user, previousEmail: previous.email };
    });
}

//////// Account deletion ////////

/**
 * Deletes the account if the session is still the one the request was made with
 * (no sessionToken: an admin deletes it, whatever the session).
 * The database removes what belongs to it (friendships, blocks, tokens, chat
 * memberships and messages). Groups left without members are deleted here, and so are the
 * planner lists the user owns, which have no foreign key.
 * Returns the deleted user and the conversations other members still have, or null.
 */
export async function deleteAccount(app: FastifyInstance, userId: number, sessionToken?: string){
    return app.prisma.transaction(async (tx) => {
        const owner = sessionToken === undefined ? { id: userId } : { id: userId, sessionToken };
        const user = await tx.orm.public.User.where(owner).forNoKeyUpdate().first();
        if (!user)
            return null;

        const memberships = await tx.orm.public.ConversationMember.where({ userId }).select('conversationId').all();
        const conversationIds = memberships.map((member) => member.conversationId);

        const lists = await tx.orm.public.TasksList.where({ ownerId: userId }).select('id').all();
        const listIds = lists.map((list) => list.id);
        if (listIds.length > 0) {
            await tx.orm.public.Tasks.where((task) => task.plannerId.in(listIds)).deleteAndCount();
            await tx.orm.public.TasksList.where((list) => list.id.in(listIds)).deleteAndCount();
        }

        await tx.orm.public.User.where({ id: userId }).delete();

        const sharedConversationIds: number[] = [];
        for (const conversationId of conversationIds) {
            const remaining = await tx.orm.public.ConversationMember.where({ conversationId }).select('id').first();
            if (remaining)
                sharedConversationIds.push(conversationId);
            else
                await tx.orm.public.Conversation.where({ id: conversationId }).delete();
        }
        return { user, sharedConversationIds };
    });
}
