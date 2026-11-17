import { fastify, type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import * as  forms from "../schema/planner.ts";

type TasksList = Models.public_TasksList;

export async function getListById(app: FastifyInstance, id: number){
    const list = await app.prisma.orm.public.TasksList.where({ id }).first();
    return list;
}

export async function searcheListInDb(app: FastifyInstance, id: number, title: string){
    const exist = await app.prisma.orm.public.TasksList.where({ id }).first();
    if(exist)
        return exist;
    const list = await app.prisma.orm.public.TasksList.where({ title }).first();
    return list;
}

export async function createList(app: FastifyInstance, newList: forms.tasksList){
    const list = await app.prisma.orm.public.TasksList.create(newList)
    return list;
}

export async function createTask(app: FastifyInstance, newTask: forms.task){
    const task = await app.prisma.orm.public.Tasks.create(newTask)
    return task;
}

export async function searcheTaskInDb(app: FastifyInstance, id: number, title: string){
    const exist = await app.prisma.orm.public.Tasks.where({ id }).first();
    if(exist)
        return exist;
    const task = await app.prisma.orm.public.Tasks.where({ title }).first();
    return task;
}

export async function getTaskById(app: FastifyInstance, id: number){
    const task = await app.prisma.orm.public.Tasks.where({ id }).first();
    return task;
}