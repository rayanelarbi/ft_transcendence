import Fastify, { type FastifyInstance } from 'fastify'
import { expect, it, onTestFinished, vi } from 'vitest'
import type { ImportedPlannerFile } from '../src/schema/planner.ts'
import plannerRoutes from '../src/routes/planner/index.ts'

// The planner routes also register the socket route, which needs the full server
vi.mock('../src/routes/planner/ws.ts', () => ({ default: async () => {} }))

const timestamp = '2026-12-01T10:00:00Z'
const backup = {
  format: 'peerly-planner',
  version: 1,
  purpose: 'backup',
  copyMode: null,
  metadata: {
    title: 'Weekly plan',
    type: 'Weekly',
    author: 'ada',
    createdAt: timestamp,
    exportedAt: timestamp,
  },
  tasks: [
    {
      title: 'First task',
      desc: '',
      status: true,
      position: 0,
      column: 'done',
      owner: null,
      createdAt: timestamp,
    },
    {
      title: 'Second task',
      desc: '',
      status: false,
      position: 1,
      column: 'todo',
      owner: null,
      createdAt: timestamp,
      dueDate: timestamp,
    },
  ],
} satisfies ImportedPlannerFile

function testServer(failSecondTask = false) {
  type Write = { id: number } & Record<string, unknown>
  const saved = { lists: [] as Write[], tasks: [] as Write[] }
  const notified = vi.fn()
  const sendToUser = vi.fn()

  const transaction = vi.fn(async (run) => {
    // Publish staged writes only when the transaction callback succeeds.
    const lists: Write[] = []
    const tasks: Write[] = []
    const result = await run({
      orm: {
        public: {
          TasksList: {
            create: async (data: Record<string, unknown>) => {
              const list = { ...data, id: 21 }
              lists.push(list)
              return list
            },
          },
          Tasks: {
            create: async (data: Record<string, unknown>) => {
              if (failSecondTask && tasks.length === 1) throw new Error('Second insert failed')
              const task = { ...data, id: 100 + tasks.length }
              tasks.push(task)
              return task
            },
          },
        },
      },
    })
    saved.lists.push(...lists)
    saved.tasks.push(...tasks)
    return result
  })

  const app = Fastify()
  app.decorate('prisma', {
    transaction,
    orm: {
      public: {
        User: {
          where: (where: { id?: number; username?: string }) => ({
            first: async () => {
              if (where.id === 7) return { id: 7, username: 'ada' }
              if (where.username === 'bob') return { id: 8, username: 'bob' }
              return null
            },
          }),
        },
        Notification: { create: notified },
      },
    },
  } as unknown as FastifyInstance['prisma'])
  app.decorate('plannerHub', { sendToUser } as unknown as FastifyInstance['plannerHub'])
  app.decorate('authenticate', async (request, reply) => {
    if (request.headers['x-test-user'] !== 'ada') {
      await reply.code(401).send({ message: 'Unauthorized' })
      return
    }
    request.user = { id: 7, username: 'ada', email: 'ada@peerly.test', sessionToken: 'session' }
  })
  app.register(plannerRoutes, { prefix: '/planner' })
  onTestFinished(() => app.close())

  return {
    saved,
    transaction,
    notified,
    sendToUser,
    post: (path: 'importPlanner' | 'sendPlanner', payload: object, signedIn = true) =>
      app.inject({
        method: 'POST',
        url: `/planner/${path}`,
        headers: signedIn ? { 'x-test-user': 'ada' } : {},
        payload,
      }),
  }
}

it('keeps planner import behind authentication', async () => {
  const { post, transaction } = testServer()
  expect((await post('importPlanner', { planner: backup }, false)).statusCode).toBe(401)
  expect(transaction).not.toHaveBeenCalled()
})

it('restores a backup with its task states and due dates', async () => {
  const { post, saved, transaction } = testServer()
  const response = await post('importPlanner', { planner: backup })

  expect(response.statusCode).toBe(201)
  expect(response.json().planner).toMatchObject({ id: 21, ownerId: 7, tasks: [100, 101] })
  expect(transaction).toHaveBeenCalledTimes(1)
  expect(saved.lists[0]).toMatchObject({ title: 'Weekly plan', private: true, ownerId: 7 })
  expect(saved.tasks).toMatchObject([
    { plannerId: 21, ownerId: 7, column: 'done', status: true, dueDate: null },
    { plannerId: 21, ownerId: 7, column: 'todo', status: false },
  ])
  expect(String(saved.tasks[1].dueDate)).toBe(timestamp)
})

it.each([
  { ...backup, copyMode: 'fresh' },
  { ...backup, metadata: { ...backup.metadata, title: ' ' } },
  { ...backup, tasks: [{}] },
  { ...backup, tasks: [{ ...backup.tasks[0], position: 0.5 }] },
  { ...backup, tasks: [{ ...backup.tasks[0], createdAt: 'tomorrow' }] },
  { ...backup, tasks: [{ ...backup.tasks[0], dueDate: 'tomorrow' }] },
])('rejects invalid data before starting a transaction', async (planner) => {
  const { post, transaction } = testServer()
  expect((await post('importPlanner', { planner })).statusCode).toBe(400)
  expect(transaction).not.toHaveBeenCalled()
})

it('rolls back the list and its first task when the second task insert fails', async () => {
  const { post, saved, transaction } = testServer(true)
  expect((await post('importPlanner', { planner: backup })).statusCode).toBe(500)
  expect(transaction).toHaveBeenCalledTimes(1)
  expect(saved).toEqual({ lists: [], tasks: [] })
})

it('sends a fresh clone to the recipient and only notifies after the copy', async () => {
  const { post, saved, notified, sendToUser } = testServer()
  const response = await post('sendPlanner', {
    recipientUsername: 'bob',
    planner: { ...backup, purpose: 'clone', copyMode: 'fresh' },
  })
  expect(response.statusCode).toBe(201)
  expect(response.json().planner).toMatchObject({ id: 21, owner: 'bob', ownerId: 8 })
  expect(saved.tasks).toHaveLength(2)
  expect(saved.tasks[0]).toMatchObject({ ownerId: 8, status: false, column: 'todo' })
  expect(notified).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 8, resourceId: 21 }))
  expect(sendToUser).toHaveBeenCalledWith(8, { type: 'list:send', listId: 21 })
})

it('reports a missing recipient without copying or sending notifications', async () => {
  const { post, transaction, notified, sendToUser } = testServer()
  const response = await post('sendPlanner', {
    recipientUsername: 'missing',
    planner: { ...backup, purpose: 'clone', copyMode: 'fresh' },
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ status: 'recipient_not_found' })
  expect(transaction).not.toHaveBeenCalled()
  expect(notified).not.toHaveBeenCalled()
  expect(sendToUser).not.toHaveBeenCalled()
})

it('rejects a backup sent as a clone and leaves failed copies unannounced', async () => {
  const { post, saved, notified, sendToUser } = testServer(true)
  expect(
    (await post('sendPlanner', { recipientUsername: 'bob', planner: backup })).statusCode,
  ).toBe(400)
  expect(
    (
      await post('sendPlanner', {
        recipientUsername: 'bob',
        planner: { ...backup, purpose: 'clone', copyMode: 'exact' },
      })
    ).statusCode,
  ).toBe(500)
  expect(saved).toEqual({ lists: [], tasks: [] })
  expect(notified).not.toHaveBeenCalled()
  expect(sendToUser).not.toHaveBeenCalled()
})
