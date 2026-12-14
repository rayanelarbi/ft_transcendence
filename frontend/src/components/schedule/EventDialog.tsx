import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { EventInput, ScheduleEvent } from '../../services/scheduleApi'
import { allDayRange, localDay, localTime, timedRange } from '../../utils/scheduleTime'
import { dayOf, formatDay, type Day } from '../../utils/week'
import ChatDialog from '../chat/ChatDialog'

type VisibleEvent = Extract<ScheduleEvent, { busy: false }>

export type EventDialogTarget = { kind: 'new'; day: Day } | { kind: 'open'; event: VisibleEvent }

type EventDialogProps = {
  target: EventDialogTarget
  // Throw to show an error in the dialog
  onSave: (input: EventInput) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

function initialForm(target: EventDialogTarget) {
  if (target.kind === 'new') {
    return {
      title: '',
      description: '',
      day: target.day,
      allDay: false,
      start: '09:00',
      end: '10:00',
      isPrivate: false,
    }
  }
  const { event } = target
  return {
    title: event.title,
    description: event.description ?? '',
    day: (event.allDay ? dayOf(event.startsAt) : null) ?? localDay(event.startsAt),
    allDay: event.allDay,
    start: event.allDay ? '09:00' : localTime(event.startsAt),
    end: event.allDay ? '10:00' : localTime(event.endsAt),
    isPrivate: event.visibility === 'PRIVATE',
  }
}

// Creates an event on a day, or shows one: editable by those who may change it
function EventDialog({ target, onSave, onDelete, onClose }: EventDialogProps) {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState(() => initialForm(target))
  const [error, setError] = useState<'times' | 'save' | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const readOnly = target.kind === 'open' && !target.event.canChange
  const update = (changes: Partial<typeof form>) =>
    setForm((current) => ({ ...current, ...changes }))

  const run = async (action: () => Promise<void>) => {
    setIsSaving(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch {
      setError('save')
    } finally {
      setIsSaving(false)
    }
  }

  const save = (event: React.FormEvent) => {
    event.preventDefault()
    const range = form.allDay ? allDayRange(form.day) : timedRange(form.day, form.start, form.end)
    if (!range) {
      setError('times')
      return
    }
    void run(() =>
      onSave({
        title: form.title.trim(),
        description: form.description.trim() || null,
        ...range,
        allDay: form.allDay,
        visibility: form.isPrivate ? 'PRIVATE' : 'PUBLIC',
      }),
    )
  }

  const title =
    target.kind === 'new'
      ? t('schedulePage.event.new')
      : readOnly
        ? form.title
        : t('schedulePage.event.edit')

  if (readOnly) {
    return (
      <ChatDialog open title={title} onClose={onClose}>
        <p className="text-sm">
          {formatDay(form.day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
          {' · '}
          {form.allDay ? t('schedulePage.allDay') : `${form.start}–${form.end}`}
        </p>
        {form.description && <p className="mt-3 whitespace-pre-wrap">{form.description}</p>}
        <div className="modal-action">
          <button type="button" className="btn" onClick={onClose}>
            {t('schedulePage.event.close')}
          </button>
        </div>
      </ChatDialog>
    )
  }

  return (
    <ChatDialog open title={title} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={save}>
        <label className="flex flex-col gap-1">
          <span className="text-sm">{t('schedulePage.event.title')}</span>
          <input
            className="input w-full"
            required
            maxLength={100}
            value={form.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm">{t('schedulePage.event.description')}</span>
          <textarea
            className="textarea w-full"
            maxLength={1000}
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm">{t('schedulePage.event.day')}</span>
          <input
            type="date"
            className="input w-full"
            required
            value={form.day}
            onChange={(event) => event.target.value && update({ day: event.target.value })}
          />
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={form.allDay}
            onChange={(event) => update({ allDay: event.target.checked })}
          />
          <span className="text-sm">{t('schedulePage.allDay')}</span>
        </label>

        {!form.allDay && (
          <div className="flex gap-3">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-sm">{t('schedulePage.event.start')}</span>
              <input
                type="time"
                className="input w-full"
                required
                value={form.start}
                onChange={(event) => update({ start: event.target.value })}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-sm">{t('schedulePage.event.end')}</span>
              <input
                type="time"
                className="input w-full"
                required
                value={form.end}
                onChange={(event) => update({ end: event.target.value })}
              />
            </label>
          </div>
        )}

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5"
            checked={form.isPrivate}
            onChange={(event) => update({ isPrivate: event.target.checked })}
          />
          <span className="text-sm">{t('schedulePage.event.private')}</span>
        </label>

        {error && (
          <p role="alert" className="text-sm text-error">
            {t(
              error === 'times'
                ? 'schedulePage.event.invalidTimes'
                : 'schedulePage.event.saveError',
            )}
          </p>
        )}

        <div className="modal-action mt-0 flex-wrap items-center justify-between">
          {target.kind === 'open' ? (
            <button
              type="button"
              className="btn btn-ghost text-error"
              disabled={isSaving}
              onClick={() => void run(onDelete)}
            >
              {t('schedulePage.event.delete')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {t('schedulePage.event.cancel')}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving || !form.title.trim()}
            >
              {t('schedulePage.event.save')}
            </button>
          </div>
        </div>
      </form>
    </ChatDialog>
  )
}

export default EventDialog
