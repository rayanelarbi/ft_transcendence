import type { FastifyReply, FastifyRequest, FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/planner.ts'
import * as forms from '../../schema/planner.ts'
import * as weekly from '../../controller/plannerWeekly.ts' // collab:
import { TaskDueDateSchema, type TaskDueDateRoute } from '../../schema/plannerWeekly.ts' // collab:

const plannerRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate)

  app.post<forms.listRoute>('/createList', {schema: forms.ListSchema}, (req, rep)=> controller.createList(app, req, rep));
  app.post('/getList', (req, rep)=> controller.getList(app, req, rep));
  app.post<{Body: {id: number, invited: string}}>('/invite', (req, rep)=> controller.inviteToList(app, req, rep));
  app.post<{Body: { id: number }}>('/completTask', (req, rep)=> controller.completTask(app, req, rep));
  app.post<{Body: { newTitle: string, id: number}}>('/updateListTitle', (req, rep)=> controller.updateListTitle(app, req, rep));
  app.post<{Body: { id: number }}>('/deleteList', (req, rep)=> controller.deleteList(app, req, rep));
  app.post<{Body: { id: number }}>('/deleteTask', (req, rep)=> controller.deleteTask(app, req, rep));
  app.post<forms.taskRoute>('/createTask', {schema: forms.TaskSchema}, (req, rep)=> controller.createTask(app, req, rep));
  app.post<{Body:{id:number, newTitle:string}}>('/updateTaskTitle', {schema: { body: {type: 'object',required: ['id', 'newTitle'],properties: {
            id: { type: 'number' },
            newTitle: { type: 'string' }
            }}
        }}, (req, rep)=> controller.updateTaskTitle(app, req, rep));
  app.post<{Body: {tasks:forms.taskWithIds[]}}>('/updateTasksPositions', (req, rep)=> controller.updateTasksPositions(app, req, rep));
  app.post<TaskDueDateRoute>('/updateTaskDueDate', {schema: TaskDueDateSchema}, (req, rep)=> weekly.updateTaskDueDate(app, req, rep)); // collab: Weekly view
  app.post<{Body: {id: number}}>('/getUsers', (req, rep) => controller.getUsers(app, req, rep));
  // app.post<{Body: {id: number}}>('/isOwner', (req, rep) => controller.isOwner(app, req, rep));
  app.post<{Body: {id: number, desc?: string, task: forms.taskDetails}}>('/updateTaskDetails', (req, rep) => controller.updateTaskDetails(app, req, rep));
  app.post<forms.importPlannerRoute>('/importPlanner', { schema: forms.ImportPlannerSchema }, (req, rep) => controller.importPlanner(app, req, rep));
  app.post<forms.sendPlannerRoute>('/sendPlanner', { schema: forms.SendPlannerSchema }, (req, rep) => controller.sendPlanner(app, req, rep));
  app.post<{Body: {listId: number, userId: number, permission:"allowedToRead" | "allowedToModify", checked: boolean}}>('/updatePermissions', (req, rep) => controller.updatePermissions(app, req, rep));
}


export default plannerRoutes
