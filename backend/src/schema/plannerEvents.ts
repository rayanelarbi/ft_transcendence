// Events of the planner socket, /planner/ws. Like the chat socket, it only
// notifies: changes are made through the REST routes, and clients fetch the
// list again when told it changed.

// Someone who has a list open
export type PlannerViewer = { id: number; username: string; avatar: string }

// Events the server pushes to the sockets that joined a list or a schedule
export type ServerPlannerEvent =
  // Someone changed the list or its tasks: fetch it again. `by` is who did it,
  // so a client can skip the refetch for its own changes.
  | { type: 'list:updated'; listId: number; by: number }
  // The list was deleted: close it
  | { type: 'list:removed'; listId: number }
  // The users who have the list open now (each once, whatever their tab count)
  | { type: 'presence'; listId: number; viewers: PlannerViewer[] }
  // The server refused to join: the list is gone or the user may not read it
  | { type: 'join:refused'; listId: number }
  // Someone changed the schedule, its members or events: fetch it again
  | { type: 'schedule:updated'; scheduleId: number; by: number }
  | { type: 'schedule:removed'; scheduleId: number }
  | { type: 'join:refused'; scheduleId: number }
  | { type: 'pong' }
  | { type: 'list:invited'; listId: number }
  | { type: 'list:send'; listId: number }

// Events a client may send
export type ClientPlannerEvent =
  | { type: 'join'; listId: number }
  | { type: 'leave'; listId: number }
  | { type: 'join'; scheduleId: number }
  | { type: 'leave'; scheduleId: number }
  | { type: 'ping' }

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

// Returns null for anything that is not a known, well-formed client event
export function parseClientEvent(raw: string): ClientPlannerEvent | null {
  let data: unknown

  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }

  if (!data || typeof data !== 'object') return null

  const event = data as Record<string, unknown>

  if (event.type === 'ping') return { type: 'ping' }

  if (event.type === 'join' || event.type === 'leave') {
    const type = event.type
    if (isPositiveInteger(event.listId))
      return type === 'join' ? { type, listId: event.listId } : { type, listId: event.listId }
    if (isPositiveInteger(event.scheduleId)) {
      return type === 'join'
        ? { type, scheduleId: event.scheduleId }
        : { type, scheduleId: event.scheduleId }
    }
  }

  return null
}
