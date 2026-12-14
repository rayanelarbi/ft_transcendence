import { apiRequest } from './http'

// Mirrors backend/src/service/schedule.ts and routes/schedules

export type Visibility = 'PRIVATE' | 'PUBLIC'
export type ScheduleAccess = 'owner' | 'editor' | 'member' | 'friend'

export type ScheduleOwner = { id: number; username: string; avatar: string }

export type ScheduleSummary = {
  id: number
  title: string
  visibility: Visibility
  owner: ScheduleOwner
  access: ScheduleAccess
  updatedAt: string
}

export type ScheduleMember = { userId: number; username: string; avatar: string; canEdit: boolean }

export type ScheduleEvent =
  | {
      id: number
      scheduleId: number
      startsAt: string
      endsAt: string
      allDay: boolean
      busy: false
      title: string
      description: string | null
      visibility: Visibility
      creatorId: number | null
      canChange: boolean
    }
  // A private event of someone else: only its slot
  | {
      id: number
      scheduleId: number
      startsAt: string
      endsAt: string
      allDay: boolean
      busy: true
    }

export type ScheduleDetail = Omit<ScheduleSummary, 'access'> & {
  access: ScheduleAccess
  members: ScheduleMember[]
  events: ScheduleEvent[]
}

export type EventInput = {
  title: string
  description: string | null
  startsAt: string
  endsAt: string
  allDay: boolean
  visibility: Visibility
}

export async function listSchedules(signal?: AbortSignal) {
  const { schedules } = await apiRequest<{ schedules: ScheduleSummary[] }>('/schedules', { signal })
  return schedules
}

export async function createSchedule(title: string, visibility: Visibility) {
  const { schedule } = await apiRequest<{ schedule: { id: number } }>('/schedules', {
    method: 'POST',
    body: { title, visibility },
  })
  return schedule
}

// The schedule with its events in [from, to)
export async function getSchedule(
  scheduleId: number,
  from: string,
  to: string,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ from, to })
  const { schedule } = await apiRequest<{ schedule: ScheduleDetail }>(
    `/schedules/${scheduleId}?${query}`,
    { signal },
  )
  return schedule
}

export function updateSchedule(
  scheduleId: number,
  changes: { title?: string; visibility?: Visibility },
) {
  return apiRequest(`/schedules/${scheduleId}`, { method: 'PATCH', body: changes })
}

export function deleteSchedule(scheduleId: number) {
  return apiRequest(`/schedules/${scheduleId}`, { method: 'DELETE' })
}

// Adds a member by username, or changes whether they can edit
export function setMember(scheduleId: number, username: string, canEdit: boolean) {
  return apiRequest(`/schedules/${scheduleId}/members`, {
    method: 'POST',
    body: { username, canEdit },
  })
}

// The owner removes a member; with their own id, a member leaves
export function removeMember(scheduleId: number, userId: number) {
  return apiRequest(`/schedules/${scheduleId}/members/${userId}`, { method: 'DELETE' })
}

export function createEvent(scheduleId: number, input: EventInput) {
  return apiRequest(`/schedules/${scheduleId}/events`, { method: 'POST', body: input })
}

export function updateEvent(eventId: number, changes: Partial<EventInput>) {
  return apiRequest(`/schedules/events/${eventId}`, { method: 'PATCH', body: changes })
}

export function deleteEvent(eventId: number) {
  return apiRequest(`/schedules/events/${eventId}`, { method: 'DELETE' })
}
