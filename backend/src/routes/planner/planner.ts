import type { FastifyReply, FastifyRequest, FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/planner.ts'
import * as forms from '../../schema/planner.ts'

const plannerRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate)

  app.post<forms.listRoute>('/createList', {schema: forms.ListSchema}, (req, rep)=> controller.createList(app, req, rep));
  app.post('/getList', (req, rep)=> controller.getList(app, req, rep));
  app.post<{Body: { id: number }}>('/completTask', (req, rep)=> controller.completTask(app, req, rep));
  app.post<{Body: { newTitle: string, id: number}}>('/updateListTitle', (req, rep)=> controller.updateListTitle(app, req, rep));
  app.post<{Body: { id: number }}>('/deleteList', (req, rep)=> controller.deleteList(app, req, rep));
  app.post<{Body: { id: number }}>('/deleteTask', (req, rep)=> controller.deleteTask(app, req, rep));
  app.post<forms.taskRoute>('/createTask', {schema: forms.TaskSchema}, (req, rep)=> controller.createTask(app, req, rep));
}


export default plannerRoutes
