import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify'
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest'

// The planner routes also register the socket route, which needs the full server
vi.mock('../src/routes/planner/ws.ts', () => ({ default: async () => {} }))

// Every handler sends back the body it got: a 200 means the schema let the request
// through, and the body shows what the handler would have read after validation.
vi.mock('../src/controller/planner.ts', () => {
  const echo = async (_app: FastifyInstance, req: FastifyRequest, rep: FastifyReply) =>
    rep.code(200).send(req.body ?? null)
  return {
    createList: echo,
    getList: echo,
    inviteToList: echo,
    completeTask: echo,
    updateListTitle: echo,
    deleteList: echo,
    deleteTask: echo,
    createTask: echo,
    updateTaskTitle: echo,
    updateTasksPositions: echo,
    getUsers: echo,
    updateTaskDetails: echo,
    importPlanner: echo,
    sendPlanner: echo,
    updatePermissions: echo,
  }
})
vi.mock('../src/controller/plannerWeekly.ts', () => ({
  updateTaskDueDate: async (_app: FastifyInstance, req: FastifyRequest, rep: FastifyReply) =>
    rep.code(200).send(req.body),
}))

const { default: plannerRoutes } = await import('../src/routes/planner/index.ts')

let app: FastifyInstance

beforeAll(async () => {
  app = Fastify()
  app.decorate('authenticate', async (request: FastifyRequest) => {
    request.user = { id: 7, username: 'ada', email: 'ada@peerly.test', sessionToken: 'session' }
  })
  await app.register(plannerRoutes, { prefix: '/planner' })
  await app.ready()
})

afterAll(() => app.close())

const post = (route: string, payload: unknown) =>
  app.inject({ method: 'POST', url: `/planner/${route}`, payload: payload as object })

// A task as the planner page keeps it and sends it back to /updateTaskDetails
const pageTask = {
  id: 41,
  plannerId: 3,
  title: 'Write the README',
  desc: 'Sections and schema',
  status: false,
  position: 0,
  column: 'todo',
  ownerId: 7,
  owner: 'ada',
  createdAt: '2026-12-01T10:00:00Z',
  dueDate: null,
  // the server's own field, kept by the page next to `desc`
  description: 'Sections and schema',
}

describe('planner routes accept what the frontend sends', () => {
  const requests: [string, unknown][] = [
    ['createList', { title: 'Sprint', typeOfList: 'Kanban' }],
    ['invite', { id: 3, invited: 'bob' }],
    ['completTask', { id: 41 }],
    ['updateListTitle', { id: 3, newTitle: 'Sprint 2' }],
    ['deleteList', { id: 3 }],
    ['deleteTask', { id: 41 }],
    [
      'createTask',
      {
        id: 1765620000000,
        plannerId: 3,
        title: 'New task',
        desc: '',
        status: false,
        column: 'todo',
        position: 0,
      },
    ],
    [
      'createTask',
      {
        plannerId: 3,
        title: 'Weekly task',
        desc: '',
        status: false,
        column: 'todo',
        position: 1,
        dueDate: '2026-12-14',
      },
    ],
    ['updateTaskTitle', { id: 41, newTitle: 'Renamed task' }],
    ['getUsers', { id: 3 }],
    ['updatePermissions', { listId: 3, userId: 8, permission: 'allowedToRead', checked: true }],
    ['updatePermissions', { listId: 3, userId: 8, permission: 'allowedToModify', checked: false }],
    ['updateTaskDetails', { id: 41, desc: pageTask.desc, task: pageTask }],
    ['updateTaskDueDate', { id: 41, dueDate: '2026-12-15', from: null }],
  ]

  it.each(requests)('%s', async (route, body) => {
    const response = await post(route, body)
    expect(response.statusCode, response.body).toBe(200)
  })

  it('updateTasksPositions with moves built by the page', async () => {
    const response = await post('updateTasksPositions', {
      tasks: [
        { id: 41, position: 1, column: 'progress', from: { position: 0, column: 'todo' } },
        // a task the page has no previous place for (JSON drops `from: undefined`)
        { id: 42, position: 0, column: 'progress' },
        // a To-Do list task: no column
        { id: 43, position: 2, column: null, from: { position: 1, column: null } },
      ],
    })
    expect(response.statusCode, response.body).toBe(200)
  })
})

describe('updateTaskDetails', () => {
  it('passes only the fields the controller reads', async () => {
    const response = await post('updateTaskDetails', {
      id: 41,
      desc: pageTask.desc,
      task: pageTask,
    })
    expect(response.json()).toEqual({
      id: 41,
      desc: 'Sections and schema',
      task: {
        title: 'Write the README',
        desc: 'Sections and schema',
        description: 'Sections and schema',
        column: 'todo',
        ownerId: 7,
      },
    })
  })

  it('accepts an unassigned task', async () => {
    const response = await post('updateTaskDetails', {
      id: 41,
      task: { ...pageTask, ownerId: null, owner: null },
    })
    expect(response.statusCode, response.body).toBe(200)
  })

  // Imports store the column and title as the file has them
  it('accepts a task imported without a column', async () => {
    const response = await post('updateTaskDetails', {
      id: 41,
      task: { ...pageTask, column: null },
    })
    expect(response.statusCode, response.body).toBe(200)
  })

  it('accepts a task imported with a short title', async () => {
    const response = await post('updateTaskDetails', { id: 41, task: { ...pageTask, title: 'A' } })
    expect(response.statusCode, response.body).toBe(200)
  })

  it('refuses a blank title', async () => {
    expect(
      (await post('updateTaskDetails', { id: 41, task: { ...pageTask, title: '   ' } })).statusCode,
    ).toBe(400)
  })

  it('refuses an unknown column', async () => {
    expect(
      (await post('updateTaskDetails', { id: 41, task: { ...pageTask, column: 'archived' } }))
        .statusCode,
    ).toBe(400)
  })

  it('refuses a missing task', async () => {
    expect((await post('updateTaskDetails', { id: 41 })).statusCode).toBe(400)
  })
})

describe('updateTasksPositions', () => {
  // Imports keep the positions of the file, which can be any integer
  it('moves a task imported with a negative position', async () => {
    const response = await post('updateTasksPositions', {
      tasks: [{ id: 41, position: 0, column: 'todo', from: { position: -5, column: 'todo' } }],
    })
    expect(response.statusCode, response.body).toBe(200)
  })

  it('refuses an empty move list', async () => {
    expect((await post('updateTasksPositions', { tasks: [] })).statusCode).toBe(400)
  })

  it('refuses an unknown column', async () => {
    expect(
      (await post('updateTasksPositions', { tasks: [{ id: 41, position: 0, column: 'archived' }] }))
        .statusCode,
    ).toBe(400)
  })

  it('refuses a decimal position', async () => {
    expect(
      (await post('updateTasksPositions', { tasks: [{ id: 41, position: 1.5, column: 'todo' }] }))
        .statusCode,
    ).toBe(400)
  })
})

describe('planner routes refuse bad bodies', () => {
  const requests: [string, string, unknown][] = [
    ['invite', 'no username', { id: 3 }],
    ['invite', 'an empty username', { id: 3, invited: '' }],
    ['completTask', 'a missing id', {}],
    ['completTask', 'a zero id', { id: 0 }],
    ['completTask', 'a text id', { id: 'abc' }],
    ['deleteList', 'a negative id', { id: -3 }],
    ['deleteTask', 'a decimal id', { id: 4.2 }],
    ['updateListTitle', 'a two-letter title', { id: 3, newTitle: 'ab' }],
    ['updateListTitle', 'a 151-letter title', { id: 3, newTitle: 'a'.repeat(151) }],
    ['updateTaskTitle', 'no title', { id: 41 }],
    ['updateTaskTitle', 'an empty title', { id: 41, newTitle: '' }],
    ['updateTaskTitle', 'three spaces', { id: 41, newTitle: '   ' }],
    ['updateTaskTitle', 'two letters inside spaces', { id: 41, newTitle: '  ab  ' }],
    ['createList', 'a two-letter title', { title: 'ab', typeOfList: 'Kanban' }],
    ['createList', 'a blank title', { title: '    ', typeOfList: 'Kanban' }],
    [
      'createTask',
      'a one-letter title',
      { plannerId: 3, title: 'a', desc: '', status: false, column: 'todo', position: 0 },
    ],
    [
      'createTask',
      'one letter inside spaces',
      { plannerId: 3, title: ' a ', desc: '', status: false, column: 'todo', position: 0 },
    ],
    ['getUsers', 'no list id', {}],
    [
      'updatePermissions',
      'an unknown permission',
      { listId: 3, userId: 8, permission: 'admin', checked: true },
    ],
    ['updatePermissions', 'no checked flag', { listId: 3, userId: 8, permission: 'allowedToRead' }],
  ]

  it.each(requests)('%s with %s', async (route, _case, body) => {
    expect((await post(route, body)).statusCode).toBe(400)
  })
})
