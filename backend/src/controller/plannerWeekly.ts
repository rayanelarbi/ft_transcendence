import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { TaskDueDateRoute } from '../schema/plannerWeekly.ts'
import * as Mutations from '../service/plannerMutations.ts'

// Moves a task to another day of the Weekly view, or back to unscheduled
export async function updateTaskDueDate(
  app: FastifyInstance,
  req: FastifyRequest<TaskDueDateRoute>,
  rep: FastifyReply,
) {
  const dueDate = Mutations.parseDueDate(req.body.dueDate)
  const from = req.body.from === undefined ? undefined : Mutations.parseDueDate(req.body.from)
  if (dueDate === undefined || (req.body.from !== undefined && from === undefined))
    return rep.code(400).send({ message: 'Invalid due date' })

  const result = await Mutations.setTaskDueDate(app, req.user.id, req.body.id, dueDate, from)
  if (result.ok) return rep.code(200).send(result.value)

  switch (result.reason) {
    case 'forbidden':
      return rep.code(403).send({ message: 'You are not allowed to modify this list' })
    case 'conflict':
      return rep.code(409).send({ message: 'Someone else moved this task since you loaded it.' })
    case 'invalid':
      return rep.code(400).send({ message: 'Invalid request' })
    default:
      return rep.code(404).send({ message: 'Task not found' })
  }
}
