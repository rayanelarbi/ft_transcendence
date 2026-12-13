import { CalendarClock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import EventDialog, { type EventDialogTarget } from '../components/schedule/EventDialog'
import MembersPanel, { type AddMemberResult } from '../components/schedule/MembersPanel'
import ScheduleHeader from '../components/schedule/ScheduleHeader'
import SchedulePicker from '../components/schedule/SchedulePicker'
import ScheduleWeek from '../components/schedule/ScheduleWeek'
import { useScheduleRoom } from '../hooks/useScheduleRoom'
import { ApiError, isAbortError } from '../services/http'
import {
  createEvent,
  createSchedule,
  deleteEvent,
  deleteSchedule,
  getSchedule,
  listSchedules,
  removeMember,
  setMember,
  updateEvent,
  updateSchedule,
  type ScheduleDetail,
  type ScheduleSummary,
  type Visibility,
} from '../services/scheduleApi'
import { getCurrentUser } from '../services/userApi'
import { weekRange } from '../utils/scheduleTime'
import { startOfWeek, today } from '../utils/week'

type Loaded = { key: string; detail: ScheduleDetail | null; error: 'not_found' | 'failed' | null }

// /schedule and /schedule/:scheduleId: shared schedules, week by week.
// Changes made by others arrive on the planner socket.
function SchedulePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const parsedId = Number(params.scheduleId)
  const selectedId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null

  const [monday, setMonday] = useState(() => startOfWeek(today()))
  const [listKey, setListKey] = useState(0)
  const [detailKey, setDetailKey] = useState(0)
  const [schedules, setSchedules] = useState<ScheduleSummary[] | null>(null)
  const [listError, setListError] = useState(false)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [myId, setMyId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<EventDialogTarget | null>(null)
  const [actionError, setActionError] = useState(false)

  const reloadList = () => setListKey((key) => key + 1)
  const reloadDetail = () => setDetailKey((key) => key + 1)

  useScheduleRoom(selectedId, {
    onChanged: () => {
      reloadDetail()
      reloadList()
    },
    onRemoved: () => {
      reloadList()
      navigate('/schedule')
    },
  })

  useEffect(() => {
    const controller = new AbortController()
    getCurrentUser(controller.signal)
      .then((user) => setMyId(user.id))
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    listSchedules(controller.signal)
      .then((list) => {
        setSchedules(list)
        setListError(false)
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) setListError(true)
      })
    return () => controller.abort()
  }, [listKey])

  const detailRequest = selectedId === null ? null : `${selectedId}:${monday}:${detailKey}`
  useEffect(() => {
    if (selectedId === null) return
    const key = `${selectedId}:${monday}:${detailKey}`
    const controller = new AbortController()
    const { from, to } = weekRange(monday)

    getSchedule(selectedId, from, to, controller.signal)
      .then((detail) => setLoaded({ key, detail, error: null }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        const notFound = error instanceof ApiError && error.status === 404
        setLoaded({ key, detail: null, error: notFound ? 'not_found' : 'failed' })
      })
    return () => controller.abort()
  }, [selectedId, monday, detailKey])

  // While another week or a refetch loads, the schedule already shown stays
  const current = loaded?.key === detailRequest ? loaded : null
  const schedule =
    current?.detail ?? (loaded?.detail?.id === selectedId ? (loaded?.detail ?? null) : null)
  const error = current?.error ?? null

  // Runs a change, then fetches the schedule as it is now
  const change = async (action: () => Promise<unknown>) => {
    setActionError(false)
    try {
      await action()
    } catch {
      setActionError(true)
    }
    reloadDetail()
  }

  const create = async (title: string, visibility: Visibility) => {
    const created = await createSchedule(title, visibility)
    reloadList()
    navigate(`/schedule/${created.id}`)
  }

  const addMember = async (username: string, canEdit: boolean): Promise<AddMemberResult> => {
    if (selectedId === null) return 'error'
    try {
      await setMember(selectedId, username, canEdit)
      reloadDetail()
      return 'added'
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 404) return 'user_not_found'
      if (error instanceof ApiError && error.status === 403) return 'blocked'
      return 'error'
    }
  }

  const leaveOrRemove = (userId: number) => {
    if (selectedId === null) return
    void change(async () => {
      await removeMember(selectedId, userId)
      if (userId === myId) {
        reloadList()
        navigate('/schedule')
      }
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 pb-24 lg:pb-6">
      <h1 className="heading flex items-center gap-2 text-2xl">
        <CalendarClock aria-hidden="true" className="size-6" />
        {t('schedulePage.title')}
      </h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-4">
          <SchedulePicker
            schedules={schedules}
            selectedId={selectedId}
            onSelect={(scheduleId) => navigate(`/schedule/${scheduleId}`)}
            onCreate={create}
          />
          {listError && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={reloadList}>
              {t('schedulePage.retry')}
            </button>
          )}
          {schedule && schedule.access !== 'friend' && (
            <MembersPanel
              schedule={schedule}
              myId={myId}
              onAdd={addMember}
              onSetCanEdit={(member, canEdit) =>
                void change(() => setMember(schedule.id, member.username, canEdit))
              }
              onRemove={leaveOrRemove}
            />
          )}
        </aside>

        <main className="flex min-w-0 flex-col gap-4">
          {selectedId === null && <p className="text-base-content/70">{t('schedulePage.pick')}</p>}

          {error === 'not_found' && (
            <p className="text-base-content/70">{t('schedulePage.notFound')}</p>
          )}
          {error === 'failed' && (
            <div className="flex items-center gap-3">
              <p className="text-error">{t('schedulePage.loadError')}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={reloadDetail}>
                {t('schedulePage.retry')}
              </button>
            </div>
          )}

          {schedule && error === null && (
            <>
              <ScheduleHeader
                schedule={schedule}
                onRename={(title) => void change(() => updateSchedule(schedule.id, { title }))}
                onVisibility={(visibility) =>
                  void change(async () => {
                    await updateSchedule(schedule.id, { visibility })
                    reloadList()
                  })
                }
                onDelete={() =>
                  void change(async () => {
                    await deleteSchedule(schedule.id)
                    reloadList()
                    navigate('/schedule')
                  })
                }
              />
              {actionError && (
                <p role="alert" className="text-sm text-error">
                  {t('schedulePage.actionError')}
                </p>
              )}
              <ScheduleWeek
                monday={monday}
                onMonday={setMonday}
                events={schedule.events}
                canAdd={schedule.access === 'owner' || schedule.access === 'editor'}
                onAdd={(day) => setDialog({ kind: 'new', day })}
                onOpen={(event) => setDialog({ kind: 'open', event })}
              />
            </>
          )}
        </main>
      </div>

      {dialog && schedule && (
        <EventDialog
          key={dialog.kind === 'new' ? `new:${dialog.day}` : `event:${dialog.event.id}`}
          target={dialog}
          onClose={() => setDialog(null)}
          onSave={async (input) => {
            if (dialog.kind === 'new') await createEvent(schedule.id, input)
            else await updateEvent(dialog.event.id, input)
            reloadDetail()
          }}
          onDelete={async () => {
            if (dialog.kind === 'open') await deleteEvent(dialog.event.id)
            reloadDetail()
          }}
        />
      )}
    </div>
  )
}

export default SchedulePage
