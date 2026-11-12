import { fastify, type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import type { IntraUserResponse } from "../schema/auth.ts";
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

export async function getSessionUser(app: FastifyInstance, id: number, sessionToken: string){
    const user = await app.prisma.orm.public.User
        .where({ id, sessionToken })
        .select('id', 'id42', 'login42', 'email', 'avatar', 'firstName', 'lastName', 'username', 'registrationCompleted')
        .first();
    return user;
}

export async function upsertIntraUser(app: FastifyInstance, intraUser: IntraUserResponse){
    const profile = {
        id42: intraUser.id,
        email: intraUser.email,
        firstName: intraUser.first_name,
        lastName: intraUser.last_name,
        username: intraUser.login,
        registrationCompleted: true,
    };
    const user = await app.prisma.orm.public.User.upsert({
        conflictOn: { login42: intraUser.login },
        update: profile,
        create: { ...profile, avatar: intraUser.image.link, login42: intraUser.login },
    });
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

//////// Password reset ////////

export async function createResetToken(app: FastifyInstance, userId: number, tokenHash: string, expiresAt: Date){
    // Only the latest link stays valid
    await app.prisma.orm.public.PasswordResetToken
        .where({ userId })
        .where((t) => t.usedAt.isNull())
        .updateAndCount({ usedAt: new Date() });
    return app.prisma.orm.public.PasswordResetToken.create({ userId, tokenHash, expiresAt });
}

// Marks the token used and returns it, or null when it is unknown, used or expired
export async function consumeResetToken(app: FastifyInstance, tokenHash: string){
    const now = new Date();
    return app.prisma.orm.public.PasswordResetToken
        .where({ tokenHash })
        .where((t) => t.usedAt.isNull())
        .where((t) => t.expiresAt.gt(now))
        .update({ usedAt: now });
}

// A new sessionToken signs the user out everywhere. The link was opened from the
// mailbox, which also confirms the address.
export async function resetPassword(app: FastifyInstance, userId: number, password: string, sessionToken: string){
    return app.prisma.orm.public.User.where({ id: userId }).update({ password, sessionToken, emailVerified: true });
}

//////// Email confirmation ////////

export async function createVerificationToken(app: FastifyInstance, userId: number, tokenHash: string, expiresAt: Date){
    // Only the latest link stays valid
    await app.prisma.orm.public.EmailVerificationToken
        .where({ userId })
        .where((t) => t.usedAt.isNull())
        .updateAndCount({ usedAt: new Date() });
    return app.prisma.orm.public.EmailVerificationToken.create({ userId, tokenHash, expiresAt });
}

// Marks the token used and returns it, or null when it is unknown, used or expired
export async function consumeVerificationToken(app: FastifyInstance, tokenHash: string){
    const now = new Date();
    return app.prisma.orm.public.EmailVerificationToken
        .where({ tokenHash })
        .where((t) => t.usedAt.isNull())
        .where((t) => t.expiresAt.gt(now))
        .update({ usedAt: now });
}

export async function markEmailVerified(app: FastifyInstance, userId: number){
    return app.prisma.orm.public.User.where({ id: userId }).update({ emailVerified: true });
}
