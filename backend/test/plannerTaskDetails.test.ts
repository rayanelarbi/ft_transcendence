import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Mutations from '../src/service/plannerMutations.ts'
import * as Service from '../src/service/planner.ts'
import { updateTaskDetails } from '../src/controller/planner.ts'
import type { UpdateTaskDetailsRoute } from '../src/schema/planner.ts'

vi.mock('../src/service/planner.ts')
vi.mock('../src/service/analytics.ts')
vi.mock('../src/service/notifications.ts')
vi.mock('../src/service/plannerMutations.ts', async (original) => ({
  ...(await original<typeof Mutations>()),
  updateTaskDetails: vi.fn(),
}))

const saved = { id: 41, plannerId: 3, status: false, description: 'Notes', column: 'todo' }

function reply() {
  const rep = { statusCode: 0, body: undefined as unknown }
  const api = {
    code(status: number) {
      rep.statusCode = status
      return api
    },
    send(body: unknown) {
      rep.body = body
      return api
    },
  }
  return { rep, api: api as unknown as FastifyReply }
}

const call = (body: UpdateTaskDetailsRoute['Body']) => {
  const { rep, api } = reply()
  const req = {
    body,
    user: { id: 7, username: 'ada' },
  } as unknown as FastifyRequest<UpdateTaskDetailsRoute>
  return updateTaskDetails({} as FastifyInstance, req, api).then(() => rep)
}

beforeEach(() => {
  vi.mocked(Service.getTaskById).mockResolvedValue(saved as never)
  vi.mocked(Service.getListById).mockResolvedValue({ allowedToRead: [7] } as never)
  vi.mocked(Mutations.updateTaskDetails).mockResolvedValue({ ok: true, value: saved } as never)
})

describe('updateTaskDetails controller', () => {
  it('keeps the column of a task imported without one', async () => {
    const rep = await call({ id: 41, task: { title: 'A', column: null, ownerId: null } })
    expect(rep.statusCode).toBe(200)
    expect(vi.mocked(Mutations.updateTaskDetails).mock.calls[0][3]).toEqual({
      title: 'A',
      description: undefined,
      column: undefined,
      ownerId: null,
    })
  })

  it('saves the column the user picked', async () => {
    await call({ id: 41, desc: 'Notes', task: { title: 'Write', column: 'done' } })
    expect(vi.mocked(Mutations.updateTaskDetails).mock.calls.at(-1)?.[3]).toMatchObject({
      column: 'done',
      description: 'Notes',
    })
  })
})

// The details check behind the controller agrees with the route schema
describe('checkTaskDetails', () => {
  it('accepts a one-letter title and no column', () => {
    expect(Mutations.checkTaskDetails({ title: 'A' })).toBe(true)
  })

  it('refuses a blank title', () => {
    expect(Mutations.checkTaskDetails({ title: '  ' })).toBe(false)
  })
})
