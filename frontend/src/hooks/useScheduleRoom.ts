import { useEffect, useRef, useState } from 'react'
import { refreshSession } from '../services/authApi'
import Conf from '../config'
import { PlannerSocket } from '../services/plannerSocket'

// Several changes often come together: one refetch for them
const REFETCH_DELAY_MS = 150

type ScheduleRoomHandlers = {
  // The open schedule changed, or updates may have been missed: fetch it again
  onChanged: () => void
  // The open schedule was deleted
  onRemoved: () => void
}

// Live updates of the shared schedule open on the page (null: none)
export function useScheduleRoom(scheduleId: number | null, handlers: ScheduleRoomHandlers) {
  const [socket] = useState(
    () =>
      new PlannerSocket({
        url: `${Conf.BACKEND_URL.replace(/^http/, 'ws')}/planner/ws`,
        refreshSession,
      }),
  )

  // Read by the socket listener, which is attached once
  const handlersRef = useRef(handlers)
  const scheduleIdRef = useRef(scheduleId)
  useEffect(() => {
    handlersRef.current = handlers
    scheduleIdRef.current = scheduleId
  })

  useEffect(() => {
    let refetchTimer: ReturnType<typeof setTimeout> | null = null
    const refetchSoon = () => {
      if (refetchTimer) return
      refetchTimer = setTimeout(() => {
        refetchTimer = null
        handlersRef.current.onChanged()
      }, REFETCH_DELAY_MS)
    }

    const unsubscribe = socket.subscribe((event) => {
      if (event.type === 'reconnected') {
        refetchSoon()
        return
      }
      if (!('scheduleId' in event) || event.scheduleId !== scheduleIdRef.current) return

      if (event.type === 'schedule:updated') refetchSoon()
      else if (event.type === 'schedule:removed') handlersRef.current.onRemoved()
    })
    socket.start()

    return () => {
      if (refetchTimer) clearTimeout(refetchTimer)
      unsubscribe()
      socket.stop()
    }
  }, [socket])

  useEffect(() => {
    if (scheduleId === null) return
    socket.joinSchedule(scheduleId)
    return () => socket.leaveSchedule(scheduleId)
  }, [socket, scheduleId])
}
