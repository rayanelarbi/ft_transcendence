import { type FastifyInstance } from "fastify";
import type { Models } from "../../prisma/contract.d";
import * as  forms from "../schema/planner.ts";
import { Temporal } from 'temporal-polyfill';
import { or } from "@prisma/orm-postgres/orm-client";


// The stored columns only, without the relations the contract adds
type TasksList = Omit<Models.public_TasksList, 'ownerUser' | 'tasks' | 'members'>;
type Task = Omit<Models.public_Tasks, 'list' | 'assignee' | 'modifier' | 'completer'>;
type User = Models.public_User;
type Orm = FastifyInstance['prisma']['orm'];

// Who can read and who can modify a list, in the shape the API has always sent:
// the owner first, then the members (ListMember) in the order they joined. A member can read; canModify
// lets them modify too.
export type ListAccess = { allowedToRead: number[]; allowedToModify: number[] };
export type ListWithAccess = TasksList & ListAccess;
// What the API sends: owner is the owner's username, read from User (the list stores only ownerId)
export type SharedList = ListWithAccess & { owner: string };
export type Member = { userId: number; canModify: boolean };

export function accessOf(ownerId: number, members: readonly Member[]): ListAccess {
    const others = members.filter((member) => member.userId !== ownerId);
    return {
        allowedToRead: [ownerId, ...others.map((member) => member.userId)],
        allowedToModify: [ownerId, ...others.filter((member) => member.canModify).map((member) => member.userId)],
    };
}

export function canModifyList(
    list: Pick<ListAccess, "allowedToModify"> & Pick<TasksList, "ownerId">,
    userId: number,
) {
    return list.ownerId === userId || list.allowedToModify.includes(userId);
}

// collab: who may open the list (and its live updates)
export function canReadList(
    list: ListAccess & Pick<TasksList, "ownerId">,
    userId: number,
) {
    return canModifyList(list, userId) || list.allowedToRead.includes(userId);
}

// The usernames of these users, by id
async function usernamesOf(db: { orm: Orm }, ids: readonly (number | null)[]) {
    const wanted = [...new Set(ids.filter((id): id is number => id !== null))];
    const users = wanted.length === 0 ? [] : await db.orm.public.User
        .select("id", "username")
        .where((user) => user.id.in(wanted))
        .all();
    return new Map(users.map((user) => [user.id, user.username]));
}

// Adds who can read and modify it to a list row; db is app.prisma or a transaction
export async function withAccess<L extends TasksList>(db: { orm: Orm }, list: L): Promise<L & ListAccess> {
    const members = await db.orm.public.ListMember.where({ listId: list.id }).select("userId", "canModify").orderBy((member) => member.id.asc()).all();
    return { ...list, ...accessOf(list.ownerId, members) };
}

// The list as the API sends it: with its access and its owner's username
export async function toSharedList(db: { orm: Orm }, list: TasksList): Promise<SharedList> {
    const [withMembers, names] = await Promise.all([withAccess(db, list), usernamesOf(db, [list.ownerId])]);
    return { ...withMembers, owner: names.get(list.ownerId) ?? "" };
}

// Adds the assignee's username to each task row
export async function withOwnerNames<T extends Task>(db: { orm: Orm }, tasks: readonly T[]): Promise<(T & { owner: string | null })[]> {
    const names = await usernamesOf(db, tasks.map((task) => task.ownerId));
    return tasks.map((task) => ({ ...task, owner: task.ownerId === null ? null : names.get(task.ownerId) ?? null }));
}

export async function withOwnerName<T extends Task>(db: { orm: Orm }, task: T): Promise<T & { owner: string | null }> {
    const [named] = await withOwnerNames(db, [task]);
    return named ?? { ...task, owner: null };
}

export async function getListById(app: FastifyInstance, id: number){
    const list = await app.prisma.orm.public.TasksList.where({ id }).first();
    return list ? toSharedList(app.prisma, list) : null;
}

// The lists the user owns or is a member of, latest change first
export async function getListsAllowed(app: FastifyInstance, userId: number): Promise<SharedList[]>
{
    const orm = app.prisma.orm.public;
    const memberships = await orm.ListMember.where({ userId }).select("listId").all();
    const sharedIds = memberships.map((member) => member.listId);

    const lists = await orm.TasksList
        .where((list) => sharedIds.length > 0 ? or(list.ownerId.eq(userId), list.id.in(sharedIds)) : list.ownerId.eq(userId))
        .orderBy((list) => list.modifiedAt.desc())
        .all();
    if (lists.length === 0)
        return [];

    const members = await orm.ListMember
        .where((member) => member.listId.in(lists.map((list) => list.id)))
        .select("listId", "userId", "canModify")
        .orderBy((member) => member.id.asc())
        .all();
    const owners = await usernamesOf(app.prisma, lists.map((list) => list.ownerId));
    return lists.map((list) => ({
        ...list,
        ...accessOf(list.ownerId, members.filter((member) => member.listId === list.id)),
        owner: owners.get(list.ownerId) ?? "",
    }));
}

// Shares the list with the user, who can then modify it too. Nothing for the owner.
// Under the list lock, like changePermission, so two invites cannot both create the row.
export async function addListEditor(app: FastifyInstance, list: Pick<TasksList, "id" | "ownerId">, userId: number) {
    if (userId === list.ownerId)
        return;
    await app.prisma.transaction(async (tx) => {
        if (!(await tx.orm.public.TasksList.where({ id: list.id }).forNoKeyUpdate().first()))
            return;
        const members = tx.orm.public.ListMember;
        const member = await members.where({ listId: list.id, userId }).select("canModify").first();
        if (!member)
            await members.create({ listId: list.id, userId, canModify: true });
        else if (!member.canModify)
            await members.where({ listId: list.id, userId }).update({ canModify: true });
    });
}


export async function searcheListInDb(app: FastifyInstance, id: number, title: string){
    const exist = await app.prisma.orm.public.TasksList.where({ id }).first();
    if(exist)
        return exist;
    const list = await app.prisma.orm.public.TasksList.where({ title }).first();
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

// The tasks of a list, in board order
export async function getListTasks(app: FastifyInstance, listId: number){
    const tasks = await app.prisma.orm.public.Tasks
        .where({ plannerId: listId })
        .orderBy((task) => task.position.asc())
        .all();
    return withOwnerNames(app.prisma, tasks);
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
    const now = Temporal.Now.instant();

    const newList: forms.tasksList = {
        title: planner.metadata.title,
        type: planner.metadata.type,
        ownerId: userId,
        createdAt: now,
        modifiedAt: now,
        private: true,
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
            status: isFresh ? false : importedTask.status,
            position: isFresh ? 0 : importedTask.position,
            column: isFresh ? "todo" : importedTask.column,
            ownerId: userId,
            plannerId: createdList.id,
            createdAt: Temporal.Instant.from(importedTask.createdAt),
            modifiedAt: now,
            private: true,
            dueDate: importedTask.dueDate
                ? Temporal.Instant.from(importedTask.dueDate)
                : null
        };

        const createdTask = await createTask(app, newTask);

        if (!createdTask) {
            throw new Error("Unable to create imported task");
        }

        newTaskIds.push(createdTask.id);
    }

    return {
        id: createdList.id,
        title: createdList.title,
        owner: username,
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
        title: planner.metadata.title,
        type: planner.metadata.type,

        ownerId: receiverId,

        createdAt: now,
        modifiedAt: now,

        private: true,
    };

    const createdList = await createList(app, newList);
    if (!createdList) {
        throw new Error("Unable to create planner");
    }

    for (const importedTask of planner.tasks) {

        const isFresh = planner.copyMode === "fresh";

        const newTask: forms.task = {
            title: importedTask.title,
            description: importedTask.desc,
            ownerId: receiverId,
            plannerId: createdList.id,
            status: isFresh ? false : importedTask.status,
            position: isFresh ? 0 : importedTask.position,
            column: isFresh ? "todo" : importedTask.column,
            createdAt: Temporal.Instant.from(importedTask.createdAt),
            modifiedAt: now,
            dueDate: importedTask.dueDate
                ? Temporal.Instant.from(importedTask.dueDate)
                : null,
            private: true
        };

        const createdTask = await createTask(app, newTask);
        if (!createdTask) {
            throw new Error("Unable to create task");
        }
    }

    return { ...createdList, owner: receiverUsername };
}
