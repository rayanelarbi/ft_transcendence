import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Temporal } from '@js-temporal/polyfill';
import type { Models } from "../../prisma/contract.d";
import * as forms from "../schema/planner.ts"
import * as Service from "../service/planner.ts";
import { appendFile } from "fs";

type TasksList = Models.public_TasksList;

export async function createList(app: FastifyInstance, req: FastifyRequest<forms.listRoute>, rep: FastifyReply)
{
    // console.log("This is the planner back !")
    try{
        await req.jwtVerify();
        const decoded= req.user;
        // console.log("DECODED is: ", decoded)

        const newList: forms.tasksList={
            title: req.body.title,
            ownerId: decoded.id,
            owner: decoded.username,
            createdAt: Temporal.Now.instant(),
            modifiedAt: Temporal.Now.instant(),
            private: true,
            tasks: [],
            allowedToModify:[decoded.id],
            allowedToRead:[decoded.id]
        }
        const list= await Service.createList(app, newList);
        return rep.code(201).send({
            message: "List created successfully",
            id:list.id,
            createdAt: list.createdAt,
            newList,
        });
    }
    catch(error: any){
        console.error("ERROR WHILE CREATING LIST:", error);
        if (error.code === "FST_JWT_AUTHORIZATION_TOKEN_EXPIRED")
            {return rep.code(401).send({error: "Access token expired"});}

        return(rep.code(500).send({
          error: 'Error while creating list',
        //   details: error instanceof Error ? error.message : error
        }))
    }

}

export default createList;