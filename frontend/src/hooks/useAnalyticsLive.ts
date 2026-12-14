import { useEffect, useRef } from 'react'
import { refreshSession } from '../services/authApi'
import {
  analyticsSocketUrl,
  connectAnalyticsSocket,
  type SocketHandlers,
} from '../services/analyticsSocket'

type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>

// refresh every 30s, but only when the tab is visible (and once when we come back to it)
export function startPolling(refresh: () => void, ms: number, page: Page = document) {
  let timer: ReturnType<typeof setInterval> | undefined

  const onVisibility = () => {
    clearInterval(timer)
    if (page.visibilityState === 'visible') {
      refresh()
      timer = setInterval(refresh, ms)
    }
  }

  if (page.visibilityState === 'visible') timer = setInterval(refresh, ms)
  page.addEventListener('visibilitychange', onVisibility)

  return () => {
    clearInterval(timer)
    page.removeEventListener('visibilitychange', onVisibility)
  }
}

type LiveOptions = {
  intervalMs: number
  page?: Page
  openSocket: (handlers: SocketHandlers) => () => void
}

// The socket tells us when something changed. While it's not connected
// (backend restarting, ...) we go back to polling.
export function startLiveUpdates(
  refresh: () => void,
  { intervalMs, page = document, openSocket }: LiveOptions,
) {
  let stopPolling: (() => void) | null = startPolling(refresh, intervalMs, page)
  let wasOpen = false

  const closeSocket = openSocket({
    onChanged: refresh,
    onStatus: (open) => {
      if (open) {
        stopPolling?.()
        stopPolling = null
        // we may have missed something while it was down
        if (wasOpen) refresh()
        wasOpen = true
      } else if (!stopPolling) {
        stopPolling = startPolling(refresh, intervalMs, page)
      }
    },
  })

  return () => {
    stopPolling?.()
    closeSocket()
  }
}

export function useAnalyticsLive(refresh: () => void, intervalMs = 30_000) {
  // keep the last refresh in a ref, otherwise we would reconnect on every render
  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(
    () =>
      startLiveUpdates(() => refreshRef.current(), {
        intervalMs,
        openSocket: (handlers) =>
          connectAnalyticsSocket({ url: analyticsSocketUrl(), refreshSession, ...handlers }),
      }),
    [intervalMs],
  )
}
