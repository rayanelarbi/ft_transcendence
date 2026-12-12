import { useEffect, useRef, useState } from 'react'
import { refreshSession } from '../api/auth'
import Conf from '../config'
import { PlannerSocket, type PlannerViewer } from '../services/plannerSocket'

// Changes often come in bursts (a drag moves several tasks): one refetch for them
const REFETCH_DELAY_MS = 150

type PlannerRoomHandlers = {
  // The open list changed, or updates may have been missed: fetch it again
  onChanged: () => void
  // The open list was deleted
  onRemoved: () => void
  // The list was shard to someon: 
  onInvited: () => void
}

/**
 * Live updates of the planner list open on the page (null: none). Returns who
 * else has it open, each once, the current user included.
 */
export function usePlannerRoom(listId: number | null, handlers: PlannerRoomHandlers) {
  const [socket] = useState(() => new PlannerSocket({
    url: `${Conf.BACKEND_URL.replace(/^http/, 'ws')}/planner/ws`,
    refreshSession,
  }))
  const [presence, setPresence] = useState<{ listId: number; viewers: PlannerViewer[] } | null>(null)

  // Read by the socket listener, which is attached once
  const handlersRef = useRef(handlers)
  const listIdRef = useRef(listId)
  useEffect(() => {
    handlersRef.current = handlers
    listIdRef.current = listId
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

    // const unsubscribe = socket.subscribe((event) => {
    //   if (event.type === 'reconnected') {
    //     refetchSoon()
    //     return
    //   }
    //   if (!('listId' in event) || event.listId !== listIdRef.current) return

    //   if (event.type === 'list:updated') refetchSoon()
    //   else if (event.type === 'list:removed') handlersRef.current.onRemoved()
    //   else if (event.type === 'presence') setPresence({ listId: event.listId, viewers: event.viewers })
    // })
    const unsubscribe = socket.subscribe((event) => {
      if (event.type === 'reconnected') {
        refetchSoon()
        return
      }

      // New invitation
      if (event.type === 'list:invited' || event.type === 'list:send') {
        handlersRef.current.onInvited()
        return
      }

      if (!('listId' in event) || event.listId !== listIdRef.current) return

      if (event.type === 'list:updated') refetchSoon()
      else if (event.type === 'list:removed') handlersRef.current.onRemoved()
      else if (event.type === 'presence') {
        setPresence({ listId: event.listId, viewers: event.viewers })
      }
    })
    socket.start()

    return () => {
      if (refetchTimer) clearTimeout(refetchTimer)
      unsubscribe()
      socket.stop()
    }
  }, [socket])

  useEffect(() => {
    if (listId === null) return
    socket.join(listId)
    return () => socket.leave(listId)
  }, [socket, listId])

  return { viewers: presence?.listId === listId ? presence.viewers : [] }
}
