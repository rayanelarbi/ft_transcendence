import type { FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/planner.ts'
import * as forms from '../../schema/planner.ts'
import * as weekly from '../../controller/plannerWeekly.ts'
import { TaskDueDateSchema, type TaskDueDateRoute } from '../../schema/plannerWeekly.ts'

const plannerRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate)

  app.post<forms.listRoute>('/createList', { schema: forms.ListSchema }, (req, rep) =>
    controller.createList(app, req, rep),
  )
  app.post('/getList', (req, rep) => controller.getList(app, req, rep))
  app.post<forms.InviteRoute>('/invite', { schema: forms.InviteSchema }, (req, rep) =>
    controller.inviteToList(app, req, rep),
  )
  app.post<forms.CompleteTaskRoute>(
    '/completTask',
    { schema: forms.CompleteTaskSchema },
    (req, rep) => controller.completTask(app, req, rep),
  )
  app.post<forms.UpdateListTitleRoute>(
    '/updateListTitle',
    { schema: forms.UpdateListTitleSchema },
    (req, rep) => controller.updateListTitle(app, req, rep),
  )
  app.post<forms.DeleteListRoute>('/deleteList', { schema: forms.DeleteListSchema }, (req, rep) =>
    controller.deleteList(app, req, rep),
  )
  app.post<forms.DeleteTaskRoute>('/deleteTask', { schema: forms.DeleteTaskSchema }, (req, rep) =>
    controller.deleteTask(app, req, rep),
  )
  app.post<forms.taskRoute>('/createTask', { schema: forms.TaskSchema }, (req, rep) =>
    controller.createTask(app, req, rep),
  )
  app.post<forms.UpdateTaskTitleRoute>(
    '/updateTaskTitle',
    { schema: forms.UpdateTaskTitleSchema },
    (req, rep) => controller.updateTaskTitle(app, req, rep),
  )
  app.post<forms.UpdateTasksPositionsRoute>(
    '/updateTasksPositions',
    { schema: forms.UpdateTasksPositionsSchema },
    (req, rep) => controller.updateTasksPositions(app, req, rep),
  )
  app.post<TaskDueDateRoute>('/updateTaskDueDate', { schema: TaskDueDateSchema }, (req, rep) =>
    weekly.updateTaskDueDate(app, req, rep),
  )
  app.post<forms.GetUsersRoute>('/getUsers', { schema: forms.GetUsersSchema }, (req, rep) =>
    controller.getUsers(app, req, rep),
  )
  app.post<forms.UpdateTaskDetailsRoute>(
    '/updateTaskDetails',
    { schema: forms.UpdateTaskDetailsSchema },
    (req, rep) => controller.updateTaskDetails(app, req, rep),
  )
  app.post<forms.importPlannerRoute>(
    '/importPlanner',
    { schema: forms.ImportPlannerSchema },
    (req, rep) => controller.importPlanner(app, req, rep),
  )
  app.post<forms.sendPlannerRoute>(
    '/sendPlanner',
    { schema: forms.SendPlannerSchema },
    (req, rep) => controller.sendPlanner(app, req, rep),
  )
  app.post<forms.UpdatePermissionsRoute>(
    '/updatePermissions',
    { schema: forms.UpdatePermissionsSchema },
    (req, rep) => controller.updatePermissions(app, req, rep),
  )
}

export default plannerRoutes
