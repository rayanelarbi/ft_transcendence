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
        if (error.code === "FST_JWT_AUTHORIZATION_TOKEN_EXPIRED")
            {return rep.code(401).send({error: "Access token expired"});}

        return(rep.code(500).send({
          error: 'Error while creating list',
        //   details: error instanceof Error ? error.message : error
        }))
    }

}

export async function createTask(app: FastifyInstance, req: FastifyRequest<forms.taskRoute>, rep: FastifyReply<forms.taskRoute>){
     try{
        await req.jwtVerify();

        const newTask: forms.task= {
            title: req.body.title,//
            status: req.body.status, //
            plannerId: req.body.plannerId,//
            createdAt: Temporal.Now.instant(),//
            modifiedAt: Temporal.Now.instant(),//
            description: req.body.desc
        }
        const task= await Service.createTask(app, newTask);
        return rep.code(201).send({
            id:task.id,
            title: task.title,
            status: task.status,
            desc: task.description,
            plannerId: task.plannerId
        });

     }
    catch(error: any){
        console.error("ERREUR CREATE TASK :", error);
        console.error("ERROR CODE :", error.code);
        console.error("ERROR MESSAGE :", error.message);
        console.error("ERROR STACK :", error.stack);
        if (error.code === "FST_JWT_AUTHORIZATION_TOKEN_EXPIRED")
            {return rep.code(401).send({message: "Access token expired"});}

        return(rep.code(500).send({message: 'Error while creating task'}))
    }
}

export default createList;