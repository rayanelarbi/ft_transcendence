import type { FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/planner.ts'
import * as forms from '../../schema/planner.ts'
import * as weekly from '../../controller/plannerWeekly.ts'
import { TaskDueDateSchema, type TaskDueDateRoute } from '../../schema/plannerWeekly.ts'
// autoload only picks index.ts in this folder, so the socket route is added from here
import plannerSocketRoutes from './ws.ts'

const plannerRoutes: FastifyPluginAsync = async (fastify) => {
  // registered before the hook: the socket checks its own session
  await fastify.register(plannerSocketRoutes)
  fastify.addHook('onRequest', fastify.authenticate)

  fastify.post<forms.ListRoute>('/createList', { schema: forms.ListSchema }, (req, rep) =>
    controller.createList(fastify, req, rep),
  )
  fastify.post('/getList', (req, rep) => controller.getList(fastify, req, rep))
  fastify.post<forms.InviteRoute>('/invite', { schema: forms.InviteSchema }, (req, rep) =>
    controller.inviteToList(fastify, req, rep),
  )
  fastify.post<forms.CompleteTaskRoute>(
    '/completTask',
    { schema: forms.CompleteTaskSchema },
    (req, rep) => controller.completeTask(fastify, req, rep),
  )
  fastify.post<forms.UpdateListTitleRoute>(
    '/updateListTitle',
    { schema: forms.UpdateListTitleSchema },
    (req, rep) => controller.updateListTitle(fastify, req, rep),
  )
  fastify.post<forms.DeleteListRoute>(
    '/deleteList',
    { schema: forms.DeleteListSchema },
    (req, rep) => controller.deleteList(fastify, req, rep),
  )
  fastify.post<forms.DeleteTaskRoute>(
    '/deleteTask',
    { schema: forms.DeleteTaskSchema },
    (req, rep) => controller.deleteTask(fastify, req, rep),
  )
  fastify.post<forms.TaskRoute>('/createTask', { schema: forms.TaskSchema }, (req, rep) =>
    controller.createTask(fastify, req, rep),
  )
  fastify.post<forms.UpdateTaskTitleRoute>(
    '/updateTaskTitle',
    { schema: forms.UpdateTaskTitleSchema },
    (req, rep) => controller.updateTaskTitle(fastify, req, rep),
  )
  fastify.post<forms.UpdateTasksPositionsRoute>(
    '/updateTasksPositions',
    { schema: forms.UpdateTasksPositionsSchema },
    (req, rep) => controller.updateTasksPositions(fastify, req, rep),
  )
  fastify.post<TaskDueDateRoute>('/updateTaskDueDate', { schema: TaskDueDateSchema }, (req, rep) =>
    weekly.updateTaskDueDate(fastify, req, rep),
  )
  fastify.post<forms.GetUsersRoute>('/getUsers', { schema: forms.GetUsersSchema }, (req, rep) =>
    controller.getUsers(fastify, req, rep),
  )
  fastify.post<forms.UpdateTaskDetailsRoute>(
    '/updateTaskDetails',
    { schema: forms.UpdateTaskDetailsSchema },
    (req, rep) => controller.updateTaskDetails(fastify, req, rep),
  )
  fastify.post<forms.ImportPlannerRoute>(
    '/importPlanner',
    { schema: forms.ImportPlannerSchema },
    (req, rep) => controller.importPlanner(fastify, req, rep),
  )
  fastify.post<forms.SendPlannerRoute>(
    '/sendPlanner',
    { schema: forms.SendPlannerSchema },
    (req, rep) => controller.sendPlanner(fastify, req, rep),
  )
  fastify.post<forms.UpdatePermissionsRoute>(
    '/updatePermissions',
    { schema: forms.UpdatePermissionsSchema },
    (req, rep) => controller.updatePermissions(fastify, req, rep),
  )
}

export default plannerRoutes
