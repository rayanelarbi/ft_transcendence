import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startPolling } from './useAnalyticsLive'


// A page whose visibility the test controls
function fakePage(visibilityState: DocumentVisibilityState = 'visible') {
  const events = new EventTarget()
  const page = {
    visibilityState,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    show() { page.visibilityState = 'visible'; events.dispatchEvent(new Event('visibilitychange')) },
    hide() { page.visibilityState = 'hidden'; events.dispatchEvent(new Event('visibilitychange')) },
  }
  return page
}

describe('startPolling', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('refreshes every 30 s while the page is visible', () => {
    const refresh = vi.fn()
    startPolling(refresh, 30_000, fakePage() as unknown as Document)

    vi.advanceTimersByTime(29_999)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60_000)
    expect(refresh).toHaveBeenCalledTimes(3)
  })

  it('stops while the tab is hidden and refreshes at once when it comes back', () => {
    const refresh = vi.fn()
    const page = fakePage()
    startPolling(refresh, 30_000, page as unknown as Document)

    page.hide()
    vi.advanceTimersByTime(120_000)
    expect(refresh).not.toHaveBeenCalled()

    page.show()
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(30_000)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('does not poll a page opened in the background until it is shown', () => {
    const refresh = vi.fn()
    const page = fakePage('hidden')
    startPolling(refresh, 30_000, page as unknown as Document)

    vi.advanceTimersByTime(90_000)
    expect(refresh).not.toHaveBeenCalled()
    page.show()
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('stops for good once cleaned up', () => {
    const refresh = vi.fn()
    const page = fakePage()
    const stop = startPolling(refresh, 30_000, page as unknown as Document)

    stop()
    vi.advanceTimersByTime(90_000)
    page.hide()
    page.show()
    expect(refresh).not.toHaveBeenCalled()
  })
})
