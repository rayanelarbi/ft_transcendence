import { describe, expect, it } from 'vitest'
import { MAX_ROOMS_PER_SOCKET, PlannerHub } from '../src/service/plannerHub.ts'
import type { HubSocket } from '../src/service/chatHub.ts'
import { parseClientEvent } from '../src/schema/plannerEvents.ts'

function fakeSocket(readyState = 1) {
  const sent: string[] = []
  const socket: HubSocket & { sent: string[] } = {
    readyState,
    sent,
    send: (data: string) => {
      sent.push(data)
    },
  }
  return socket
}

const updated = { type: 'list:updated', listId: 7, by: 1 } as const
const user = (id: number) => ({ id, username: `user${id}`, avatar: `/a/${id}.png` })

describe('PlannerHub', () => {
  it('sends only to the sockets that joined the list', () => {
    const hub = new PlannerHub()
    const viewer = fakeSocket()
    const elsewhere = fakeSocket()
    hub.join(7, user(1), viewer)
    hub.join(8, user(2), elsewhere)

    expect(hub.send(7, updated)).toBe(1)
    expect(viewer.sent).toEqual([JSON.stringify(updated)])
    expect(elsewhere.sent).toEqual([])
  })

  it('skips sockets that are not open', () => {
    const hub = new PlannerHub()
    hub.join(7, user(1), fakeSocket(3))

    expect(hub.send(7, updated)).toBe(0)
  })

  it('lists each viewer once, whatever their tab count', () => {
    const hub = new PlannerHub()
    hub.join(7, user(1), fakeSocket())
    hub.join(7, user(1), fakeSocket())
    hub.join(7, user(2), fakeSocket())

    expect(hub.viewers(7)).toEqual([user(1), user(2)])
  })

  it('sends the viewers to the room', () => {
    const hub = new PlannerHub()
    const socket = fakeSocket()
    hub.join(7, user(1), socket)

    hub.sendPresence(7)
    expect(JSON.parse(socket.sent[0])).toEqual({ type: 'presence', listId: 7, viewers: [user(1)] })
  })

  it('removes a socket that leaves', () => {
    const hub = new PlannerHub()
    const socket = fakeSocket()
    hub.join(7, user(1), socket)

    expect(hub.leave(7, socket)).toBe(true)
    expect(hub.leave(7, socket)).toBe(false)
    expect(hub.viewers(7)).toEqual([])
  })

  it('removes a closed socket from all its lists', () => {
    const hub = new PlannerHub()
    const socket = fakeSocket()
    const other = fakeSocket()
    hub.join(7, user(1), socket)
    hub.join(8, user(1), socket)
    hub.join(8, user(2), other)

    expect(hub.leaveAll(socket)).toEqual([7, 8])
    expect(hub.viewers(7)).toEqual([])
    expect(hub.viewers(8)).toEqual([user(2)])
  })

  it('empties the room of a deleted list', () => {
    const hub = new PlannerHub()
    const socket = fakeSocket()
    hub.join(7, user(1), socket)
    hub.join(8, user(1), socket)

    hub.closeRoom(7)
    expect(hub.viewers(7)).toEqual([])
    expect(hub.leaveAll(socket)).toEqual([8])
  })

  it('limits the lists one socket can open', () => {
    const hub = new PlannerHub()
    const socket = fakeSocket()
    for (let listId = 1; listId <= MAX_ROOMS_PER_SOCKET; listId++) {
      expect(hub.join(listId, user(1), socket)).toBe(true)
    }

    expect(hub.join(MAX_ROOMS_PER_SOCKET + 1, user(1), socket)).toBe(false)
    // Joining a list it already has is not a new room
    expect(hub.join(1, user(1), socket)).toBe(true)
  })
})

describe('parseClientEvent', () => {
  it('reads join, leave and ping', () => {
    expect(parseClientEvent('{"type":"join","listId":3}')).toEqual({ type: 'join', listId: 3 })
    expect(parseClientEvent('{"type":"leave","listId":3}')).toEqual({ type: 'leave', listId: 3 })
    expect(parseClientEvent('{"type":"ping"}')).toEqual({ type: 'ping' })
  })

  it('reads joining and leaving a schedule', () => {
    expect(parseClientEvent('{"type":"join","scheduleId":4}')).toEqual({
      type: 'join',
      scheduleId: 4,
    })
    expect(parseClientEvent('{"type":"leave","scheduleId":4}')).toEqual({
      type: 'leave',
      scheduleId: 4,
    })
    expect(parseClientEvent('{"type":"join","scheduleId":-4}')).toBeNull()
  })

  it('refuses a list id that is not a positive integer', () => {
    expect(parseClientEvent('{"type":"join","listId":0}')).toBeNull()
    expect(parseClientEvent('{"type":"join","listId":"3"}')).toBeNull()
    expect(parseClientEvent('{"type":"join","listId":1.5}')).toBeNull()
  })

  it('refuses unknown events and invalid JSON', () => {
    expect(parseClientEvent('{"type":"typing","listId":3}')).toBeNull()
    expect(parseClientEvent('not json')).toBeNull()
    expect(parseClientEvent('null')).toBeNull()
  })
})
