import type { FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";

type User = Models.public_User;

export async function connexion(server: FastifyInstance, user: User){
    const updatedUser = await server.prisma.orm.public.User
        .where({ id: user.id })
        .update({
            registrationCompeleted: true,
        });
    console.log("User is connected !")
    return updatedUser
}

