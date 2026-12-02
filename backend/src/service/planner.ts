import { fastify, type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import * as  forms from "../schema/planner.ts";
import { Temporal } from '@js-temporal/polyfill';
import { title } from "node:process";


type TasksList = Models.public_TasksList;

export async function getListById(app: FastifyInstance, id: number){
    const list = await app.prisma.orm.public.TasksList.where({ id }).first();
    return list;
}

export async function deleteList(app: FastifyInstance, id: number){
    const list = await app.prisma.orm.public.TasksList.where({ id }).delete();
    return list;
}

export async function getListsByUserId(app: FastifyInstance, userId: number) {
    const userLists = await app.prisma.orm.public.TasksList.where({ ownerId: userId }).orderBy((list) => list.modifiedAt.desc()).all();
    return userLists;
}

export async function searcheListInDb(app: FastifyInstance, id: number, title: string){
    const exist = await app.prisma.orm.public.TasksList.where({ id }).first();
    if(exist)
        return exist;
    const list = await app.prisma.orm.public.TasksList.where({ title }).first();
    return list;
}

export async function updateListTasks(app: FastifyInstance, listId: number, updatedTasks: number[]){
    const list = await app.prisma.orm.public.TasksList.where({id:listId}).update({ tasks: updatedTasks })
    return list;
}

export async function updateListTitle(app: FastifyInstance, listId: number, newTitle: string){
    const list = await app.prisma.orm.public.TasksList.where({id:listId}).update({ title: newTitle })
    return list;
}

export async function updateListTime(app: FastifyInstance, listId: number, newTime: Temporal.Instant){
    const list = await app.prisma.orm.public.TasksList.where({id:listId}).update({ modifiedAt: newTime })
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

export async function getListTasks(app: FastifyInstance, ids: number[]){
   const tasks = await app.prisma.orm.public.Tasks.where((task) => task.id.in(ids)).all();

    return tasks;
}

export async function deleteTask(app: FastifyInstance, id: number){
    const task = await app.prisma.orm.public.Tasks.where({ id }).delete();
    return task;
}

export async function updateTasktitle(app: FastifyInstance, id: number, newTitle: string){
    const task = await app.prisma.orm.public.Tasks.where({ id }).update({title: newTitle});
    return task;
}

export async function updateTaskStatus(app: FastifyInstance, id: number){
    const oldTask = await app.prisma.orm.public.Tasks.where({ id }).first();
    if(!oldTask)
        throw new Error("task not found");
    const task = await app.prisma.orm.public.Tasks.where({ id }).update({status: !oldTask.status})
        return task;
}

export async function updateTaskPosition(app: FastifyInstance, id: number, newPosition: number, newColumn: string){
    const task = await app.prisma.orm.public.Tasks.where({ id }).update({position:newPosition, column:newColumn});
        return task;
}