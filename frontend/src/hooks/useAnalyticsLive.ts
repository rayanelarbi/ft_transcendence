import { useEffect, useRef } from 'react'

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

  if (page.visibilityState === 'visible')
    timer = setInterval(refresh, ms)
  page.addEventListener('visibilitychange', onVisibility)

  return () => {
    clearInterval(timer)
    page.removeEventListener('visibilitychange', onVisibility)
  }
}

export function useAnalyticsLive(refresh: () => void, intervalMs = 30_000) {
  // keep the last refresh in a ref, otherwise the timer restarts on every render
  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => startPolling(() => refreshRef.current(), intervalMs), [intervalMs])
}
