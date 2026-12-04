import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Temporal } from 'temporal-polyfill';
import * as forms from "../schema/planner.ts"
import * as Service from "../service/planner.ts";
// import { searcheUserByUsername, searcheUserInDb } from "../service/auth.ts";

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
        const newTask: forms.task= {
            title: req.body.title,
            status: req.body.status, 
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
        if (!Service.canModifyList(list, req.user.id)) {
            return rep.code(403).send({message: "You are not allowed to modify this list"});
        }
        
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
        const existingTask = await Service.getTaskById(app, id)
        if (!existingTask)
            return rep.code(404).send({message: "Error: Couldn't update task status. Task not found."})

        const list = await Service.getListById(app, existingTask.plannerId)
        if (!list)
            return rep.code(404).send({message: "Error: Task list not found."})
        if (!Service.canModifyList(list, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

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
        const newTitle= req.body.newTitle
        const id = req.body.id
        const existingList = await Service.getListById(app, id)
        if (!existingList)
            return rep.code(404).send({message: "Error: Couldn't update list title. List not found."})
        if (!Service.canModifyList(existingList, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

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
        const id = req.body.id
        const existingList = await Service.getListById(app, id)
        if (!existingList)
            return rep.code(404).send({message:"Error deleting list: No list found."})
        if (!Service.canModifyList(existingList, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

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
        const id = req.body.id
        const existingTask = await Service.getTaskById(app, id)
        if (!existingTask)
            return rep.code(404).send({message:"Error deleting task: No task found."})

        const list = await Service.getListById(app, existingTask.plannerId)
        if (!list)
            return rep.code(404).send({message:"Error deleting task: List not found."})
        if (!Service.canModifyList(list, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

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
        const id = req.body.id
        const newTitle= req.body.newTitle
        const existingTask = await Service.getTaskById(app, id)
        if (!existingTask)
            return rep.code(404).send({message:"Error updating task: No task found."})

        const list = await Service.getListById(app, existingTask.plannerId)
        if (!list)
            return rep.code(404).send({message:"Error updating task: List not found."})
        if (!Service.canModifyList(list, req.user.id))
            return rep.code(403).send({message: "You are not allowed to modify this list"})

        const updatedTask = await Service.updateTasktitle(app, id, newTitle);
        if(!updatedTask)
            return(rep.code(404).send({message:"Error updating task: No task found."}))
        return(rep.code(200).send(updatedTask))
    } catch (error) {
        return(rep.code(500).send({message:"Error while updating task."}))  
    }
}

export async function updateTasksPositions(app: FastifyInstance, req: FastifyRequest<{Body: {tasks:forms.taskWithIds[]}}>, rep: FastifyReply)
{
    try {
        const tasks = req.body.tasks
        // Every moved task must be in a list the user may modify
        const checkedLists = new Set<number>()
        for (const task of tasks) {
            const existingTask = await Service.getTaskById(app, task.id)
            if (!existingTask)
                return(rep.code(404).send({message: "Tasks not found"}));
            if (checkedLists.has(existingTask.plannerId))
                continue
            const list = await Service.getListById(app, existingTask.plannerId)
            if (!list)
                return rep.code(404).send({message: "Error: Task list not found."})
            if (!Service.canModifyList(list, req.user.id))
                return rep.code(403).send({message: "You are not allowed to modify this list"})
            checkedLists.add(list.id)
        }
        for (const task of tasks) {
            console.log("///ID :", task.id);
            console.log("////Position :", task.position);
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
        return(rep.code(200).send());
    } catch (error) {
        return(rep.code(500).send());
    }
}


export default createList;
