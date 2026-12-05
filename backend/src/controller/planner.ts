import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Temporal } from 'temporal-polyfill';
import * as forms from "../schema/planner.ts"
import * as Service from "../service/planner.ts";
import * as Mutations from "../service/plannerMutations.ts"; // collab:
// import { searcheUserByUsername, searcheUserInDb } from "../service/auth.ts";

// collab: answers for a planner change the service refused
function sendRefusal(rep: FastifyReply, reason: Mutations.RefusalReason, notFoundMessage: string)
{
    if (reason === "forbidden")
        return rep.code(403).send({message: "You are not allowed to modify this list"})
    if (reason === "invalid")
        return rep.code(400).send({message: "Invalid request"})
    if (reason === "conflict")
        return rep.code(409).send({message: "The list changed since you loaded it."})
    return rep.code(404).send({message: notFoundMessage})
}

export async function createList(app: FastifyInstance, req: FastifyRequest<forms.listRoute>, rep: FastifyReply)
{
    console.log("////////// BODY RECEIVED:", req.body);
    console.log("////////// TYPE RECEIVED:", req.body.typeOfList);
    try{
        const decoded= req.user;

        const newList: forms.tasksList={
            title: req.body.title,
            type: req.body.typeOfList,
            ownerId: decoded.id,
            owner: decoded.username,
            createdAt: Temporal.Now.instant(),
            modifiedAt: Temporal.Now.instant(),
            private: true,
            tasks: [],
            allowedToModify:[decoded.id],
            allowedToRead:[decoded.id]
        }
        console.log("///////// input for type is: ", newList.type);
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
        }))
    }
}

export async function getListTasks(app: FastifyInstance, ids: number[])
{
    if (ids.length === 0)
        return [];
    const tasksList= await Service.getListTasks(app, ids);
    if(!tasksList)
        {throw new Error("Error while getting tasks from list");} 
    return tasksList;
}

export async function getList(app: FastifyInstance, req: FastifyRequest, rep: FastifyReply)
{
    try{
        const userId= req.user.id;
        const userList=  await Service.getListsAllowed(app, userId);
        // const userList= await Service.getListsByUserId(app, userId);

        // const test = await Service.getListsAllowed(app, userId);
        // console.log("/////// test query is: ", test);

        const listsWithTasks = await Promise.all(userList.map(async (list) => {
                const tasks = await getListTasks(app,[...(list.tasks ?? [])]);
            return {...list,fullTasks: tasks};
        }));
        // console.log("Return of getList:\n", listsWithTasks);
        return rep.code(200).send(listsWithTasks);
    }
    catch(error){
        return(rep.code(500).send({
          message: 'Error while retrievieng user lists',
        }))
    }

}

export async function createTask(app: FastifyInstance, req: FastifyRequest<forms.taskRoute>, rep: FastifyReply<forms.taskRoute>){
     try{
        // collab: one transaction creates the task, adds it to the list and dates both
        const dueDate = Mutations.parseDueDate(req.body.dueDate ?? null);
        if (dueDate === undefined)
            return rep.code(400).send({message: "Invalid due date"});
        const result = await Mutations.createTask(app, req.user.id, {
            dueDate,
            listId: req.body.plannerId,
            title: req.body.title,
            description: req.body.desc,
            status: req.body.status,
            position: req.body.position,
            column: req.body.column ?? null,
        });
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error creating task: List not found");
        const task = result.value;

        return rep.code(201).send({
            id:task.id,
            title: task.title,
            status: task.status,
            desc: task.description,
            plannerId: task.plannerId, 
            position: task.position ? task.position :-1, 
            column: task.column ? task.column : "none",
            dueDate: task.dueDate // collab:
        });

     }
    catch(error: any){
        console.error("ERREUR CREATE TASK :", error);
        return(rep.code(500).send({message: 'Error while creating task'}))
    }
}

export async function completTask(app: FastifyInstance, req: FastifyRequest<{Body: {id: number}}>, rep: FastifyReply)
{
    try {
        // collab: toggled under the list transaction, with completedAt/completedBy
        const result = await Mutations.toggleTask(app, req.user.id, req.body.id)
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error: Couldn't update task status. Task not found.")
        return(rep.code(200).send(result.value));
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task status."}))
    }
}

export async function updateListTitle(app: FastifyInstance, req: FastifyRequest<{Body: {newTitle: string, id: number}}>, rep: FastifyReply)
{
    try {
        // collab: renames and dates the list in one transaction
        const result = await Mutations.renameList(app, req.user.id, req.body.id, req.body.newTitle)
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error: Couldn't update list title. List not found.")
        return(rep.code(200).send(result.value));
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating list title."}))
    }
}

export async function deleteList(app: FastifyInstance, req: FastifyRequest<{Body: { id: number }}>, rep: FastifyReply)
{
    try {
        const id = req.body.id
        const existingList = await Service.getListById(app, id)
        if (!existingList)
            return rep.code(404).send({message:"Error deleting list: No list found."})
        if (!Service.canModifyList(existingList, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

        const deletedList = await Service.deleteList(app, id);
        if(!deletedList)
            return(rep.code(404).send({message:"Error deleting list: No list found."}))
        Mutations.notifyListRemoved(app, id) // collab:
        return(rep.code(200).send({id, message:"List has been deleted."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while deleting list."}))  
    }
}

export async function deleteTask(app: FastifyInstance, req: FastifyRequest<{Body: { id: number }}>, rep: FastifyReply)
{
    try {
        // collab: also removes the id from the list and dates the list
        const result = await Mutations.deleteTask(app, req.user.id, req.body.id)
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error deleting task: No task found.")
        return(rep.code(200).send({id: result.value.id, message:"Task has been deleted."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while deleting task."}))  
    }
}

export async function updateTaskTitle(app: FastifyInstance, req: FastifyRequest<{Body: { id: number, newTitle: string}}>, rep: FastifyReply)
{
    try {
        // collab: saves modifiedAt/modifiedBy and dates the list
        const result = await Mutations.renameTask(app, req.user.id, req.body.id, req.body.newTitle)
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error updating task: No task found.")
        return(rep.code(200).send(result.value))
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task."}))  
    }
}

export async function updateTasksPositions(app: FastifyInstance, req: FastifyRequest<{Body: {tasks:forms.taskWithIds[]}}>, rep: FastifyReply)
{
    try {
        // collab: all moves of one list in one transaction; every task must be in that list
        const moves = (req.body.tasks ?? []).map((task) => ({id: task.id, position: task.position, column: task.column, from: task.from}))
        const result = await Mutations.moveTasks(app, req.user.id, moves)
        // collab: another user moved first; the client shows these tasks instead
        if (!result.ok && "tasks" in result)
            return rep.code(409).send({message: "The list changed: someone else moved these tasks.", tasks: result.tasks})
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Tasks not found")
        return(rep.code(200).send({message: "tasks positions updated."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating tasks positions."}))  
    }
}

export async function inviteToList(app: FastifyInstance, req: FastifyRequest<{Body: {id:number, invited: string}}>, rep: FastifyReply)
{
    try {
        const username = req.body.invited;
        const listId = req.body.id;
        console.log("username and listId is: ", username, listId);
        const list = await Service.getListById(app, listId)
        if (!list)
            return rep.code(404).send({message: "Error invite: List not found."})
        if (!Service.canModifyList(list, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

        const user = await Service.searcheUserByUsername(app, username);

        if(!user)
            return(rep.code(404).send("Error invite: User not fount."));
        const isAllowedToRead = await Service.isAllowedToRead(app, listId, user.id);
        const isAllowedToModify = await Service.isAllowedToModify(app, listId, user.id);
        if(!isAllowedToRead )
            await Service.addUserToReadList(app, listId, user.id);
        if(!isAllowedToModify)
            await Service.addUserToModifyList(app, listId, user.id);
        Mutations.notifyListUpdated(app, listId, req.user.id) // collab: the members changed
        return(rep.code(200).send());
    } catch (error) {
        return(rep.code(500).send());
    }
}


export default createList;
