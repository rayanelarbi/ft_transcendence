import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Temporal } from 'temporal-polyfill';
import * as forms from "../schema/planner.ts"
import * as Service from "../service/planner.ts";
import { recordActivity } from "../service/analytics.ts";
import * as Mutations from "../service/plannerMutations.ts"; // collab:
import { createNotification } from '../service/notifications.ts'
import { searcheUserInDb } from "../service/auth.ts";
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

async function isOwnerList(app: FastifyInstance, userId: number, listId: number)
{
    const list= await Service.getListById(app, listId);
    if(!list)
        return (false);

    if(list.ownerId == userId)
        return(true)
    return false;
}

export async function createList(app: FastifyInstance, req: FastifyRequest<forms.listRoute>, rep: FastifyReply)
{
    try{
        const decoded= req.user;

        const newList: forms.tasksList={
            title: req.body.title,
            type: req.body.typeOfList,
            author: decoded.username,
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
        return rep.code(200).send({id:userId,list:listsWithTasks});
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
            author: req.user.username,
            status: req.body.status,
            owner: req.user.username,
            description: req.body.desc,
            position: req.body.position,
            column: req.body.column ?? null,
        });
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error creating task: List not found");
        const task = result.value;
        const planner = await Service.getListById(app, task.plannerId);
        if(planner && planner.allowedToRead.length > 1)
        {
            for(const memberId of planner.allowedToRead)
            {
                if (memberId === task.ownerId)
                    continue;
                await createNotification(app, {
                    recipientId: memberId,
                    actorId: task.ownerId,
                    type: 'TASK_CREATED',
                    resourceType: 'task',
                    resourceId: task.id,
                    })
            }
        }

        return rep.code(201).send({
            id:task.id,
            title: task.title,
            owner: task.owner,
            ownerId: task.ownerId, 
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
        await recordActivity(app, req.user.id, 'tasksCompleted', result.value.status ? 1 : -1);
        const planner = await Service.getListById(app, result.value.plannerId);
        if(planner && planner.allowedToRead.length > 1)
        {
            for(const memberId of planner.allowedToRead)
            {
                if (memberId === req.user.id)
                    continue;
                await createNotification(app, {
                    recipientId: memberId,
                    actorId: req.user.id,
                    type: 'TASK_UPDATED',
                    resourceType: 'task',
                    resourceId: result.value.id,
                    })
            }
        }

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
        //update: only owner should be able to delete
        const id = req.body.id
        if(!isOwnerList(app,req.user.id,id))
            return(rep.code(403).send({message: "No rights to delete action."}))
        // collab: deletes the list's tasks with it, under the list lock, then tells the viewers
        const result = await Mutations.removeList(app, req.user.id, id)
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error deleting list: No list found.")
        return(rep.code(200).send({id, message:"List has been deleted."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while deleting list."}))  
    }
}

export async function deleteTask(app: FastifyInstance, req: FastifyRequest<{Body: { id: number }}>, rep: FastifyReply)
{
    try {
        // collab: also removes the id from the list and dates the list
        //update: only owner should be able to delete
        const task= await Service.getTaskById(app,req.body.id);
        if(!isOwnerList(app,req.user.id,req.body.id))
            return(rep.code(403).send({message: "No rights to delete action."}))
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
        const planner = await Service.getListById(app, result.value.plannerId);
        if(planner && planner.allowedToRead.length > 1)
        {
            for(const memberId of planner.allowedToRead)
            {
                if (memberId === req.user.id)
                    continue;
                await createNotification(app, {
                    recipientId: memberId,
                    actorId: req.user.id,
                    type: 'TASK_UPDATED',
                    resourceType: 'task',
                    resourceId: result.value.id,
                    })
            }
        }
        return(rep.code(200).send(result.value))
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task."}))  
    }
}

export async function updateTaskDetails(app: FastifyInstance, req: FastifyRequest<{Body: { id: number, desc?: string, task: forms.taskDetails}}>, rep: FastifyReply)
{
    try {
        const id= req.body.id
        const newTask = req.body.task
        console.log("UPDATE TASK BODY:", JSON.stringify(req.body, null, 2));
        if (!id || !newTask) {
        return rep.code(400).send({
            message: "Missing task ID or task data."
        });
    }
        // collab: under the list lock, on the task's own list; status follows the column
        // sarah's client sends the description beside the task, as body.desc
        const description = typeof req.body.desc === "string" ? req.body.desc
            : typeof newTask.desc === "string" ? newTask.desc : newTask.description
        // moving a task in or out of the "done" column also counts in the stats
        const before = await Service.getTaskById(app, id)
        const result = await Mutations.updateTaskDetails(app, req.user.id, id, {
            title: newTask.title,
            description,
            column: newTask.column,
            ownerId: newTask.ownerId,
        })
        // console.log("MUTATION RESULT:", JSON.stringify(result, null, 2));
        if (!result.ok)
            return sendRefusal(rep, result.reason, "Error updating task: No task found.")
        if (before && before.status !== result.value.status)
            await recordActivity(app, req.user.id, 'tasksCompleted', result.value.status ? 1 : -1);
        const planner = await Service.getListById(app, result.value.plannerId);
        if(planner && planner.allowedToRead.length > 1)
        {
            for(const memberId of planner.allowedToRead)
            {
                if (memberId === req.user.id)
                    continue;
                await createNotification(app, {
                    recipientId: memberId,
                    actorId: req.user.id,
                    type: 'TASK_UPDATED',
                    resourceType: 'task',
                    resourceId: result.value.id,
                    })
            }
        }
        return(rep.code(200).send({...result.value, desc: result.value.description}))
    } catch (error) {
        console.error("UPDATE TASK DETAILS ERROR:", error);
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
        // console.log("username and listId is: ", username, listId);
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
        // Notify the invited user, even if they haven't joined the list room
        app.plannerHub.sendToUser(user.id, {type: 'list:invited',listId}) //updated: for invited list user to get list without reloading page
        await createNotification(app, {
            recipientId: user.id,
            actorId: req.user.id,
            type: 'TASK_MEMBER_ADDED',
            resourceType: 'task',
            resourceId: listId,
        })
        return(rep.code(200).send());
    } catch (error) {
        return(rep.code(500).send());
    }
}

export async function getUsers(app: FastifyInstance, req: FastifyRequest<{Body: {id: number}}>, rep: FastifyReply)
{
    try {
        const userId = req.body.id;
        const user = await Service.getUserById(app, userId);

        if(!user)
            return(rep.code(404).send())
        // collab: never the password, email or session token
        return(rep.code(200).send({id: user.id, username: user.username, avatar: user.avatar}))
    } catch (error) {
        return(rep.code(500).send("Error: user not found"))
    }
}

// export async function isOwner(app: FastifyInstance, req: FastifyRequest<{Body: {id: number}}>, rep: FastifyReply)
// {
//     try {
//         await req.jwtVerify();
//         const currentUserId = req.user.id;
//         const listId = req.body.id;

//         if(currentUserId == listId)
//             return(rep.code(200).send(true))
//         return(rep.code(200).send(false))
//     } catch (error) {
//         return(rep.code(500).send("Error: can't define user"))
//     }
// }

// export async function updatePermissions(
//     app: FastifyInstance,
//     req: FastifyRequest<{
//         Body: {
//             listId: number;
//             userId: number;
//             permission: "allowedToRead" | "allowedToModify";
//             checked: boolean;
//         }
//     }>,
//     rep: FastifyReply
// ) {
//     try {
//         const { listId, userId, permission, checked } = req.body;

//         // collab: owner only, under the list lock; the viewers then reload the list
//         const result = await Mutations.changePermission(app, req.user.id, listId, userId, permission, checked)
//         if (!result.ok && result.reason === "forbidden")
//             return rep.code(403).send({error: "You are not allowed to modify these permissions"})
//         if (!result.ok && result.reason === "invalid")
//             return rep.code(400).send({error: "Invalid permission"})
//         if (!result.ok)
//             return rep.code(404).send({error: "List not found"})
//         if (
//             permission !== "allowedToRead" &&
//             permission !== "allowedToModify"
//         ) {
//             return rep.code(400).send({
//                 error: "Invalid permission"
//             });
//         }

//         const existingList = await Service.getListById(app, listId);
//         if (!existingList) {
//             return rep.code(404).send({
//                 error: "List not found"
//             });
//         }

//         if (existingList.ownerId !== currentUserId) {
//             return rep.code(403).send({
//                 error: "You are not allowed to modify these permissions"
//             });
//         }

//         // Change permissions
//         let list;

//         if (permission === "allowedToRead") {
//             list = checked
//                 ? await Service.addUserToReadList(app, listId, userId)
//                 : await Service.removeUserFromReadList(app, listId, userId);
//         } else {
//             list = checked
//                 ? await Service.addUserToModifyList(app, listId, userId)
//                 : await Service.removeUserFromModifyList(app, listId, userId);
//         }

//         return rep.code(200).send(result.value);

//     } catch (error) {
//         console.error(error);

//         return rep.code(500).send({
//             error: "Error while updating permissions"
//         });
//     }
// }

export async function updatePermissions(
    app: FastifyInstance,
    req: FastifyRequest<{
        Body: {
            listId: number;
            userId: number;
            permission: "allowedToRead" | "allowedToModify";
            checked: boolean;
        }
    }>,
    rep: FastifyReply
) {
    try {
        const { listId, userId, permission, checked } = req.body;

        // collab: owner only, under the list lock; the viewers then reload the list
        const result = await Mutations.changePermission(app, req.user.id, listId, userId, permission, checked)
        if (!result.ok && result.reason === "forbidden")
            return rep.code(403).send({error: "You are not allowed to modify these permissions"})
        if (!result.ok && result.reason === "invalid")
            return rep.code(400).send({error: "Invalid permission"})
        if (!result.ok)
            return rep.code(404).send({error: "List not found"})

        return rep.code(200).send(result.value);

    } catch (error) {
        console.error(error);

        return rep.code(500).send({
            error: "Error while updating permissions"
        });
    }
}


export async function importPlanner(
    app: FastifyInstance,
    req: FastifyRequest<forms.importPlannerRoute>,
    rep: FastifyReply
) {
    try {
        const userId = req.user.id;
        const username = req.user.username;
        const planner = req.body.planner;

        if (
            planner.format !== "peerly-planner" ||
            planner.version !== 1 
        ) {
            return rep.code(400).send({
                message: "Invalid planner file"
            });
        }

        const importedList = await Service.importPlannerData(
            app,
            planner,
            userId,
            username
        );

        return rep.code(201).send({
            message: "Planner imported successfully",
            planner: importedList
        });

    } catch (error: any) {
        console.error("IMPORT PLANNER ERROR:", error);

        if (error.code === "FST_JWT_AUTHORIZATION_TOKEN_EXPIRED") {
            return rep.code(401).send({
                message: "Access token expired"
            });
        }

        return rep.code(500).send({
            message: "Error while importing planner"
        });
    }
}

// export async function sendPlanner(app: FastifyInstance, req: FastifyRequest<forms.sendPlannerRoute>, rep: FastifyReply)
// {
//     try {
//         await req.jwtVerify();
//         const username = req.body.username;
//         const planner = req.body.planner;
//         const senderId = req.user.id;
//         const sender = await Service.getUserById(app, senderId);
//         const receiver = await Service.searcheUserByUsername(app,username);

//         if (!sender || !receiver) {
//             return rep.code(404).send({message: "Sender or receiver not found."});}
//         if (sender.id === receiver.id) {
//             return rep.code(400).send({message: "You cannot send a planner to yourself."});}
//         if (sender.username !== planner.metadata.author) {
//             return rep.code(403).send({message: "User is not planner author."});
//         }

//         const importedList = await Service.importPlannerData(app,planner,receiver.id,receiver.username);
//         return rep.code(201).send({message: "Planner successfully sent.",planner: importedList});
//     }
//     catch (error) {
//         return rep.code(500).send({message: "An error occurred while sending the planner."});
//     }
// }


export async function sendPlanner(
    app: FastifyInstance,
    req: FastifyRequest<{
        Body: {
            recipientUsername: string,
            planner: forms.importPlannerRoute["Body"]["planner"]
        }
    }>,
    rep: FastifyReply
) {
    try {
        await req.jwtVerify();
        const username = req.body.recipientUsername;
        const planner = req.body.planner;
        const senderId = req.user.id;

        const usernameT = req.body.recipientUsername;
        const receiverT = await Service.searcheUserByUsername(app, username);
        console.log("Username reçu :", usernameT);
        console.log("Destinataire trouvé :", receiverT?.username);

        const sender = await Service.getUserById(app, senderId);
        const receiver = await Service.searcheUserByUsername(app, username);
        if (!sender || !receiver) {
            return rep.code(404).send({message: "Sender or receiver not found."});
        }
        if (sender.username !== planner.metadata.author) 
            {return rep.code(403).send({message: "User is not planner author."});}

        if (
            planner.format !== "peerly-planner" ||
            planner.version !== 1 ||
            planner.purpose !== "clone"
        ) {
            return rep.code(400).send({
                message: "Invalid planner format."
            });
        }

        const newPlanner = await Service.sendPlannerData(app,planner,receiver.id,receiver.username);
        return rep.code(201).send({message: "Planner successfully sent.",planner: newPlanner});

    } catch (error) {
        req.log.error(error);

        return rep.code(500).send({
            message: "An error occurred while sending the planner."
        });
    }
}



export default createList;
