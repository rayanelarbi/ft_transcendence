import { type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import * as  forms from "../schema/planner.ts";
import { Temporal } from 'temporal-polyfill';
import { param } from "@prisma/orm-postgres/relational-core/expression";


type TasksList = Models.public_TasksList;
type User = Models.public_User;


export function canModifyList(
    list: Pick<TasksList, "ownerId" | "allowedToModify">,
    userId: number,
) {
    return list.ownerId === userId || list.allowedToModify.includes(userId);
}

// collab: who may open the list (and its live updates)
export function canReadList(
    list: Pick<TasksList, "ownerId" | "allowedToRead" | "allowedToModify">,
    userId: number,
) {
    return canModifyList(list, userId) || list.allowedToRead.includes(userId);
}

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

export async function getListsAllowed(app: FastifyInstance,userId: number)
{
    const userIdParam = param(userId, {
        codecId: "pg/int4@1"
    });

    const plan = app.prisma.sql.public.TasksList
        .select("id",
            "title",
            "type",
            "ownerId",
            "owner",
            "createdAt",
            "modifiedAt",
            "tasks",
            "allowedToRead",
            "allowedToModify",
            "private")
        .where((list, fns) =>
            fns.or(
                fns.eq(list.ownerId, userId),

                fns.raw`${userIdParam} = ANY(${list.allowedToRead})`
                    .returns("pg/bool@1"),

                fns.raw`${userIdParam} = ANY(${list.allowedToModify})`
                    .returns("pg/bool@1")
            )
        )
        .orderBy("modifiedAt", { direction: "desc" })
        .build();

    return await app.prisma.runtime().query(plan);
}

export async function isAllowedToRead(app: FastifyInstance,listId: number, userId: number): Promise<boolean> {

    const plan = app.prisma.sql.public.TasksList
        .select("id")
        .where((list, fns) =>
            fns.and(
                fns.eq(list.id, listId),
                fns.raw`
                    ${param(userId, { codecId: "pg/int4@1" })}
                    = ANY(${list.allowedToRead})
                `.returns("pg/bool@1")
            )
        )
        .build();

    const result = await app.prisma.runtime().query(plan);
    return result.length > 0;
}

export async function isAllowedToModify(app: FastifyInstance,listId: number, userId: number): Promise<boolean> {

    const plan = app.prisma.sql.public.TasksList
        .select("id")
        .where((list, fns) =>
            fns.and(
                fns.eq(list.id, listId),
                fns.raw`
                    ${param(userId, { codecId: "pg/int4@1" })}
                    = ANY(${list.allowedToModify})
                `.returns("pg/bool@1")
            )
        )
        .build();

    const result = await app.prisma.runtime().query(plan);
    return result.length > 0;
}


export async function addUserToReadList(
    app: FastifyInstance,
    listId: number,
    userId: number
) {
    const plan = app.prisma.sql.public.TasksList
        .update((list, fns) => ({
            allowedToRead: fns.raw`
                array_append(
                    ${list.allowedToRead},
                    ${param(userId, { codecId: "pg/int4@1" })}
                )
            `.returns("pg/int4@1")
        }))
        .where((list, fns) => fns.eq(list.id, listId))
        .build();

    await app.prisma.runtime().execute(plan);
    return await getListById(app, listId);
}


export async function removeUserFromReadList(
    app: FastifyInstance,
    listId: number,
    userId: number
) {
    const plan = app.prisma.sql.public.TasksList
        .update((list, fns) => ({
            allowedToRead: fns.raw`
                array_remove(
                    ${list.allowedToRead},
                    ${param(userId, { codecId: "pg/int4@1" })}
                )
            `.returns("pg/int4@1")
        }))
        .where((list, fns) => fns.eq(list.id, listId))
        .build();

    await app.prisma.runtime().execute(plan);
    return await getListById(app, listId);
}


export async function addUserToModifyList(app: FastifyInstance,listId: number,userId: number)
{
    const plan = app.prisma.sql.public.TasksList
        .update((list, fns) => ({
            allowedToModify: fns.raw`
                array_append(
                    ${list.allowedToModify},
                    ${param(userId, { codecId: "pg/int4@1" })}
                )
            `.returns("pg/int4@1")
        }))
        .where((list, fns) => fns.eq(list.id, listId))
        .build();

    await app.prisma.runtime().execute(plan);
    return await getListById(app, listId);
}


export async function removeUserFromModifyList(
    app: FastifyInstance,
    listId: number,
    userId: number
) {
    const plan = app.prisma.sql.public.TasksList
        .update((list, fns) => ({
            allowedToModify: fns.raw`
                array_remove(
                    ${list.allowedToModify},
                    ${param(userId, { codecId: "pg/int4@1" })}
                )
            `.returns("pg/int4@1")
        }))
        .where((list, fns) => fns.eq(list.id, listId))
        .build();

    await app.prisma.runtime().execute(plan);
    return await getListById(app, listId);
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

export async function getListByPlannerMeta(app: FastifyInstance, title: string, type: string, author: string, createdAt: Temporal.Instant){
   const list = await app.prisma.orm.public.TasksList.where({title, type, author, createdAt}).first();
    return list;
}

export async function deleteTask(app: FastifyInstance, id: number){
    const task = await app.prisma.orm.public.Tasks.where({ id }).delete();
    return task;
}

export async function updateTasktitle(app: FastifyInstance, id: number, newTitle: string){
    const task = await app.prisma.orm.public.Tasks.where({ id }).update({title: newTitle});
    return task;
}

// export async function updateTaskDetails(app: FastifyInstance, id: number, newTask: forms.task){
//     const task = await app.prisma.orm.public.Tasks.where({ id }).update(newTask);
//     return task;
// }

export async function updateTaskDetails(
    app: FastifyInstance,
    id: number,
    newTask: forms.task
) {
    const updatedTask = await app.prisma.orm.public.Tasks
        .where({ id })
        .update({
            title: newTask.title,
            description: newTask.description,
            status: newTask.status,
            column: newTask.column,
            position: newTask.position,
            ownerId: newTask.ownerId,
            owner: newTask.owner
        });

    return updatedTask;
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

export async function searcheUserByUsername(app: FastifyInstance, username: string){
    const user = await app.prisma.orm.public.User.where({ username }).first();
    return user;
}

export async function getUserById(app: FastifyInstance, id: number){
    const user = await app.prisma.orm.public.User.where({ id }).first();
    return user;
}


export async function importPlannerData(
    app: FastifyInstance,
    planner: forms.ImportedPlannerFile,
    userId: number,
    username: string
) {
    // 1. Créer le nouveau planner
    const now = Temporal.Now.instant();

    const newList: forms.tasksList = {
        author: planner.metadata.author,
        title: planner.metadata.title,
        type: planner.metadata.type,
        ownerId: userId,
        owner: username,
        createdAt: now,
        modifiedAt: now,
        private: true,

        tasks: [],

        // Seul le nouveau propriétaire possède les permissions
        allowedToRead: [userId],
        allowedToModify: [userId]
    };

    const createdList = await createList(app, newList);

    if (!createdList) {
        throw new Error("Unable to create planner");
    }

    // 2. Préparer les tâches
    const newTaskIds: number[] = [];

    for (const importedTask of planner.tasks) {

        const isFresh = planner.copyMode === "fresh";

        const newTask: forms.task = {
            title: importedTask.title,
            description: importedTask.desc,
            author: planner.metadata.author,
            status: isFresh ? false : importedTask.status,

            position: isFresh ? 0 : importedTask.position,
            column: isFresh ? "todo" : importedTask.column,

            owner: username,
            ownerId: userId,

            plannerId: createdList.id,

            createdAt: Temporal.Instant.from(importedTask.createdAt),
            modifiedAt: now,

            private: true
        };

        const createdTask = await createTask(app, newTask);

        if (!createdTask) {
            throw new Error("Unable to create imported task");
        }

        newTaskIds.push(createdTask.id);
    }

    // 3. Enregistrer les IDs dans le planner
    const updatedList = await updateListTasks(
        app,
        createdList.id,
        newTaskIds
    );

    if (!updatedList) {
        throw new Error("Unable to update planner tasks");
    }

    return {
        id: createdList.id,
        title: createdList.title,
        owner: createdList.owner,
        ownerId: createdList.ownerId,
        tasks: newTaskIds
    };
}


export async function sendPlannerData(
    app: FastifyInstance,
    planner: forms.ImportedPlannerFile,
    receiverId: number,
    receiverUsername: string
) {
    const now = Temporal.Now.instant();

    const newList: forms.tasksList = {
        author: planner.metadata.author,
        title: planner.metadata.title,
        type: planner.metadata.type,

        ownerId: receiverId,
        owner: receiverUsername,

        createdAt: now,
        modifiedAt: now,

        private: true,
        tasks: [],

        allowedToRead: [receiverId],
        allowedToModify: [receiverId]
    };

    const createdList = await createList(app, newList);
    if (!createdList) {
        throw new Error("Unable to create planner");
    }

    const newTaskIds: number[] = [];
    for (const importedTask of planner.tasks) {

        const isFresh = planner.copyMode === "fresh";

        const newTask: forms.task = {
            title: importedTask.title,
            description: importedTask.desc,

            author: planner.metadata.author,

            owner: receiverUsername,
            ownerId: receiverId,

            plannerId: createdList.id,

            status: isFresh ? false : importedTask.status,

            position: isFresh ? 0 : importedTask.position,
            column: isFresh ? "todo" : importedTask.column,

            createdAt: Temporal.Instant.from(importedTask.createdAt),
            modifiedAt: now,

            private: true
        };

        const createdTask = await createTask(app, newTask);
        if (!createdTask) {
            throw new Error("Unable to create task");
        }
        newTaskIds.push(createdTask.id);
    }

    const updatedList = await updateListTasks(app, createdList.id, newTaskIds);
    if (!updatedList) {
        throw new Error("Unable to update planner tasks");
    }
    return createdList;
}
