import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Temporal } from '@js-temporal/polyfill';
import type { Models } from "../../prisma/contract.d";
import * as forms from "../schema/planner.ts"
import * as Service from "../service/planner.ts";
import fastifyJwt from "@fastify/jwt";
import { error } from "node:console";
// import { searcheUserByUsername, searcheUserInDb } from "../service/auth.ts";

type TasksList = Models.public_TasksList;

async function isAllowedList(app: FastifyInstance, listId: number, userId: number)
{
    try {
        const list = await Service.getListById(app, listId);
        if(!list)
            throw new Error("List not found");

        if(userId == list.ownerId ||list.allowedToModify.includes(userId) )
            return true;
    return false
    } catch (error) {
        return false;
    }
}

export async function createList(app: FastifyInstance, req: FastifyRequest<forms.listRoute>, rep: FastifyReply)
{
    console.log("////////// BODY RECEIVED:", req.body);
    console.log("////////// TYPE RECEIVED:", req.body.typeOfList);
    try{
        await req.jwtVerify();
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
        await req.jwtVerify();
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
        await req.jwtVerify();

        const newTask: forms.task= {
            title: req.body.title,
            author: req.user.username,
            status: req.body.status,
            owner: req.user.username,
            ownerId: req.user.id,
            plannerId: req.body.plannerId,
            createdAt: Temporal.Now.instant(),
            modifiedAt: Temporal.Now.instant(),
            description: req.body.desc,
            position: req.body.position,
            private: true, 
            column: req.body.column
        }
        const list = await Service.getListById(app, req.body.plannerId);
        if (!list) {
            return rep.code(404).send({message: "Error creating task: List not found"});}
        
        const task= await Service.createTask(app, newTask);
        const updatedTasks = [...(list.tasks ?? []), task.id];
        const success = await Service.updateListTasks(app, list.id, updatedTasks)
        if(!success){
            await Service.deleteTask(app, task.id)
            return(rep.code(412).send({message:"Error: could not create task"}))}
        // if(!task.position || !task.column)
        //         return (rep.code(201).send(task))

        return rep.code(201).send({
            id:task.id,
            title: task.title,
            owner: task.owner,
            ownerId: task.ownerId, 
            status: task.status,
            desc: task.description,
            plannerId: task.plannerId, 
            position: task.position ? task.position :-1, 
            column: task.column ? task.column : "none" 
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

export async function completTask(app: FastifyInstance, req: FastifyRequest<{Body: {id: number}}>, rep: FastifyReply)
{
    try {
        const id= req.body.id
        const task= await Service.updateTaskStatus(app, id)
        if(!task)
            return(rep.code(404).send({message: "Error: Couldn't update task status. Task not found."}))
        return(rep.code(200).send(task));
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task status."}))
    }
}

export async function updateListTitle(app: FastifyInstance, req: FastifyRequest<{Body: {newTitle: string, id: number}}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify()
        const newTitle= req.body.newTitle
        const id = req.body.id
        if(!(await isAllowedList(app,id, req.user.id)))
            return(rep.code(403).send())
        const list= await Service.updateListTitle(app, id, newTitle)
        if(!list)
            return(rep.code(404).send({message: "Error: Couldn't update list title. List not found."}))
        const newTime = Temporal.Now.instant()
        const updatedList = await Service.updateListTime(app, id, newTime)
        if(!updatedList)
                throw new Error("Error while updating time")
        return(rep.code(200).send(list));
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating list title."}))
    }
}

export async function deleteList(app: FastifyInstance, req: FastifyRequest<{Body: { id: number }}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify();
        const id = req.body.id
        if(!(await isAllowedList(app,id, req.user.id)))
            return(rep.code(403).send())
        const deletedList = await Service.deleteList(app, id);
        if(!deletedList)
            return(rep.code(404).send({message:"Error deleting list: No list found."}))
        return(rep.code(200).send({id, message:"List has been deleted."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while deleting list."}))  
    }
}

export async function deleteTask(app: FastifyInstance, req: FastifyRequest<{Body: { id: number }}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify()
        const id = req.body.id
        const task = await Service.getTaskById(app, id);
        if(!task)
                throw new Error("Error");
        if(!(await isAllowedList(app,task.plannerId, req.user.id)))
            return(rep.code(403).send())
        const deletedTask = await Service.deleteTask(app, id);
        if(!deletedTask)
            return(rep.code(404).send({message:"Error deleting task: No task found."}))
        return(rep.code(200).send({id, message:"Task has been deleted."}))
    } catch (error) {
        return(rep.code(500).send({message:"Error while deleting task."}))  
    }
}

export async function updateTaskTitle(app: FastifyInstance, req: FastifyRequest<{Body: { id: number, newTitle: string}}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify()
        const id = req.body.id
        const newTitle= req.body.newTitle
        const task = await Service.getTaskById(app, id)
        if(!task)
            throw new Error("Error updating task");
        if(!(await isAllowedList(app,task.plannerId, req.user.id)))
            return(rep.code(403).send())
        const updatedTask = await Service.updateTasktitle(app, id, newTitle);
        if(!updatedTask)
            return(rep.code(404).send({message:"Error updating task: No task found."}))
        return(rep.code(200).send(updatedTask))
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task."}))  
    }
}

export async function updateTaskDetails(app: FastifyInstance, req: FastifyRequest<{Body: { id: number,desc: string, task: forms.task}}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify()
        const id= req.body.id
        const incomingTask = req.body.task
        const newDesc= req.body.desc
        if(!(await isAllowedList(app,incomingTask.plannerId, req.user.id)))
            return(rep.code(403).send())
        if (!id || !incomingTask) {
            return rep.code(400).send({
                message: "Missing task ID or task data."
            });
        }
        const newTask:forms.task={
            author: incomingTask.author,
            title: incomingTask.title,
            status: incomingTask.status,
            owner: incomingTask.owner,
            ownerId: incomingTask.ownerId,
            plannerId: incomingTask.plannerId,
            description: newDesc,
            position: incomingTask.position,
            private: incomingTask.private, 
            column: incomingTask.column, 
            createdAt: incomingTask.createdAt,
            modifiedAt: incomingTask.modifiedAt
        }
        const updatedTask = await Service.updateTaskDetails(app, id, newTask);
        if(!updatedTask)
            return(rep.code(404).send({message:"Error updating task: No task found."}))
        console.log("//////UPDATING TASK: DESC==", updatedTask.description)
        return(rep.code(200).send({id: updatedTask.id, task:updatedTask, desc: updatedTask.description}))
    } catch (error) {
        console.error("UPDATE TASK DETAILS ERROR:", error);
        return(rep.code(500).send({message:"Error while updating task."}))  
    }
}

export async function updateTasksPositions(app: FastifyInstance, req: FastifyRequest<{Body: {tasks:forms.taskWithIds[]}}>, rep: FastifyReply)
{
    try {
        await req.jwtVerify()
        const tasks = req.body.tasks
        if(!(await isAllowedList(app,tasks[0].plannerId, req.user.id)))
            return(rep.code(403).send())
        for (const task of tasks) {
            const update= await Service.updateTaskPosition(app, task.id, task.position, task.column)
            if(!update)
                return(rep.code(404).send({message: "Tasks not found"}));
            console.log("updated task !!!!: ", update)
        }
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
        const user = await Service.searcheUserByUsername(app, username);

        if(!user)
            return(rep.code(404).send("Error invite: User not fount."));
        const isAllowedToRead = await Service.isAllowedToRead(app, listId, user.id);
        const isAllowedToModify = await Service.isAllowedToModify(app, listId, user.id);
        if(!isAllowedToRead )
            await Service.addUserToReadList(app, listId, user.id);
        if(!isAllowedToModify)
            await Service.addUserToModifyList(app, listId, user.id);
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
        return(rep.code(200).send(user))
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
        await req.jwtVerify();
        const currentUserId = req.user.id;
        const { listId, userId, permission, checked } = req.body;

        if (
            permission !== "allowedToRead" &&
            permission !== "allowedToModify"
        ) {
            return rep.code(400).send({
                error: "Invalid permission"
            });
        }

        const existingList = await Service.getListById(app, listId);
        if (!existingList) {
            return rep.code(404).send({
                error: "List not found"
            });
        }

        if (existingList.ownerId !== currentUserId) {
            return rep.code(403).send({
                error: "You are not allowed to modify these permissions"
            });
        }

        // Change permissions
        let list;

        if (permission === "allowedToRead") {
            list = checked
                ? await Service.addUserToReadList(app, listId, userId)
                : await Service.removeUserFromReadList(app, listId, userId);
        } else {
            list = checked
                ? await Service.addUserToModifyList(app, listId, userId)
                : await Service.removeUserFromModifyList(app, listId, userId);
        }

        return rep.code(200).send(list);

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
        await req.jwtVerify();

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