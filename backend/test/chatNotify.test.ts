import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WS_CLOSE_SESSION_ENDED } from '../src/schema/chatEvents.ts'
import * as chat from '../src/service/chat.ts'
import { ChatHub } from '../src/service/chatHub.ts'
import { notifyAccountDeleted } from '../src/service/chatNotify.ts'

vi.mock('../src/service/chat.ts')
vi.mock('../src/service/blocks.ts')

const OPEN = 1

function fakeSocket() {
  return { readyState: OPEN, send: vi.fn(), close: vi.fn() }
}

type FakeSocket = ReturnType<typeof fakeSocket>

function fakeApp() {
  const chatHub = new ChatHub<FakeSocket>()
  const log = { error: vi.fn() }
  return { app: { chatHub, log } as never, chatHub, log }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('notifyAccountDeleted', () => {
  it('tells the members left in each conversation to fetch it again', async () => {
    const { app, chatHub } = fakeApp()
    const grace = fakeSocket()
    const linus = fakeSocket()
    chatHub.add(2, grace)
    chatHub.add(3, linus)
    vi.mocked(chat.listMemberIds).mockImplementation(async (_app, conversationId) =>
      conversationId === 10 ? [2] : [2, 3],
    )

    await notifyAccountDeleted(app, 7, [10, 11])

    expect(grace.send.mock.calls.map(([data]) => JSON.parse(data))).toEqual([
      { type: 'conversation:updated', conversationId: 10 },
      { type: 'conversation:updated', conversationId: 11 },
    ])
    expect(linus.send.mock.calls.map(([data]) => JSON.parse(data))).toEqual([
      { type: 'conversation:updated', conversationId: 11 },
    ])
  })

  it('closes every tab of the deleted user like an ended session', async () => {
    const { app, chatHub } = fakeApp()
    const firstTab = fakeSocket()
    const secondTab = fakeSocket()
    const otherUser = fakeSocket()
    chatHub.add(7, firstTab)
    chatHub.add(7, secondTab)
    chatHub.add(2, otherUser)

    await notifyAccountDeleted(app, 7, [])

    expect(firstTab.close).toHaveBeenCalledWith(WS_CLOSE_SESSION_ENDED, 'Account deleted')
    expect(secondTab.close).toHaveBeenCalledWith(WS_CLOSE_SESSION_ENDED, 'Account deleted')
    expect(otherUser.close).not.toHaveBeenCalled()
  })

  it('still closes the tabs when the members cannot be loaded', async () => {
    const { app, chatHub, log } = fakeApp()
    const tab = fakeSocket()
    chatHub.add(7, tab)
    vi.mocked(chat.listMemberIds).mockRejectedValue(new Error('db down'))

    await notifyAccountDeleted(app, 7, [10])

    expect(log.error).toHaveBeenCalled()
    expect(tab.close).toHaveBeenCalled()
  })

  it('ignores a socket that throws while closing', async () => {
    const { app, chatHub } = fakeApp()
    const broken = fakeSocket()
    broken.close.mockImplementation(() => {
      throw new Error('closing')
    })
    const tab = fakeSocket()
    chatHub.add(7, broken)
    chatHub.add(7, tab)

    await expect(notifyAccountDeleted(app, 7, [])).resolves.toBeUndefined()
    expect(tab.close).toHaveBeenCalled()
  })
})
