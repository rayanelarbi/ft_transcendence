import { describe, expect, it } from 'vitest'
import { ChatHub, type HubSocket } from '../src/service/chatHub.ts'
import { parseClientEvent } from '../src/schema/chatEvents.ts'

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

const event = { type: 'conversation:updated', conversationId: 7 } as const

describe('ChatHub', () => {
  it('sends to every socket of the users', () => {
    const hub = new ChatHub()
    const firstTab = fakeSocket()
    const secondTab = fakeSocket()
    const other = fakeSocket()
    hub.add(1, firstTab)
    hub.add(1, secondTab)
    hub.add(2, other)

    expect(hub.send([1], event)).toBe(2)
    expect(firstTab.sent).toEqual([JSON.stringify(event)])
    expect(secondTab.sent).toEqual([JSON.stringify(event)])
    expect(other.sent).toEqual([])
  })

  it('sends once to a user listed twice', () => {
    const hub = new ChatHub()
    const socket = fakeSocket()
    hub.add(1, socket)

    expect(hub.send([1, 1], event)).toBe(1)
    expect(socket.sent).toHaveLength(1)
  })

  it('ignores users without a socket', () => {
    const hub = new ChatHub()
    expect(hub.send([42], event)).toBe(0)
  })

  it('skips sockets that are not open', () => {
    const hub = new ChatHub()
    const closing = fakeSocket(2)
    hub.add(1, closing)

    expect(hub.send([1], event)).toBe(0)
    expect(closing.sent).toEqual([])
  })

  it('keeps going when a socket throws', () => {
    const hub = new ChatHub()
    const broken: HubSocket = {
      readyState: 1,
      send: () => {
        throw new Error('closed')
      },
    }
    const working = fakeSocket()
    hub.add(1, broken)
    hub.add(1, working)

    expect(hub.send([1], event)).toBe(1)
    expect(working.sent).toHaveLength(1)
  })

  it('forgets a user when the last socket is removed', () => {
    const hub = new ChatHub()
    const firstTab = fakeSocket()
    const secondTab = fakeSocket()
    hub.add(1, firstTab)
    hub.add(1, secondTab)

    hub.remove(1, firstTab)
    expect(hub.isConnected(1)).toBe(true)
    expect(hub.connectionCount).toBe(1)

    hub.remove(1, secondTab)
    expect(hub.isConnected(1)).toBe(false)
    expect(hub.connectionCount).toBe(0)
  })

  it('ignores removing an unknown socket', () => {
    const hub = new ChatHub()
    expect(() => hub.remove(1, fakeSocket())).not.toThrow()
  })
})

describe('parseClientEvent', () => {
  it('reads a ping', () => {
    expect(parseClientEvent('{"type":"ping"}')).toEqual({ type: 'ping' })
  })

  it('reads a typing event and drops extra fields', () => {
    expect(parseClientEvent('{"type":"typing","conversationId":3,"userId":99}')).toEqual({
      type: 'typing',
      conversationId: 3,
    })
  })

  it('refuses a typing event without a valid conversation', () => {
    expect(parseClientEvent('{"type":"typing"}')).toBeNull()
    expect(parseClientEvent('{"type":"typing","conversationId":"3"}')).toBeNull()
    expect(parseClientEvent('{"type":"typing","conversationId":0}')).toBeNull()
    expect(parseClientEvent('{"type":"typing","conversationId":1.5}')).toBeNull()
  })

  it('refuses unknown events and invalid JSON', () => {
    expect(parseClientEvent('{"type":"message:new"}')).toBeNull()
    expect(parseClientEvent('not json')).toBeNull()
    expect(parseClientEvent('null')).toBeNull()
    expect(parseClientEvent('[1,2]')).toBeNull()
  })
})
