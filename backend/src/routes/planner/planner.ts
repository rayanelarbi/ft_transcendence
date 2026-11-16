import type { FastifyReply, FastifyRequest, FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/planner.ts'
import * as forms from '../../schema/planner.ts'

const plannerRoutes: FastifyPluginAsync = async (app) => {
  app.post<forms.listRoute>('/planner', {schema: forms.ListSchema}, (req, rep)=> controller.createList(app, req, rep));
}


export default plannerRoutes