import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScheduleDetail, Visibility } from '../../services/scheduleApi'
import ChatDialog from '../chat/ChatDialog'

type ScheduleHeaderProps = {
  schedule: ScheduleDetail
  onRename: (title: string) => void
  onVisibility: (visibility: Visibility) => void
  onDelete: () => void
}

// The schedule's title and who sees it. The owner renames it, makes it private
// or public, and deletes it.
function ScheduleHeader({ schedule, onRename, onVisibility, onDelete }: ScheduleHeaderProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isOwner = schedule.access === 'owner'

  const finishRename = () => {
    const title = draft?.trim()
    setDraft(null)
    if (title && title !== schedule.title) onRename(title)
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 max-w-full">
        {draft !== null ? (
          <input
            className="input input-lg w-full min-w-0 max-w-full"
            autoFocus
            maxLength={60}
            value={draft}
            aria-label={t('schedulePage.rename')}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={finishRename}
            onKeyDown={(event) => {
              if (event.key === 'Enter') finishRename()
              if (event.key === 'Escape') setDraft(null)
            }}
          />
        ) : isOwner ? (
          <button
            type="button"
            className="max-w-full text-left text-3xl font-bold underline underline-offset-8 wrap-anywhere"
            title={t('schedulePage.rename')}
            onClick={() => setDraft(schedule.title)}
          >
            {schedule.title}
          </button>
        ) : (
          <h1 className="text-3xl font-bold wrap-anywhere">{schedule.title}</h1>
        )}
        <p className="mt-2 text-sm wrap-anywhere text-base-content/70">
          {schedule.access === 'owner'
            ? t(`schedulePage.visibility.${schedule.visibility}Hint`)
            : `${t('schedulePage.ownedBy', { name: schedule.owner.username })} · ${t(`schedulePage.access.${schedule.access}`)}`}
        </p>
      </div>

      {isOwner && (
        <div className="flex items-center gap-2">
          <select
            className="select select-sm"
            value={schedule.visibility}
            aria-label={t('schedulePage.visibility.label')}
            onChange={(event) => onVisibility(event.target.value as Visibility)}
          >
            <option value="PRIVATE">{t('schedulePage.visibility.PRIVATE')}</option>
            <option value="PUBLIC">{t('schedulePage.visibility.PUBLIC')}</option>
          </select>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-error"
            onClick={() => setConfirmDelete(true)}
          >
            {t('schedulePage.delete')}
          </button>
        </div>
      )}

      <ChatDialog
        open={confirmDelete}
        title={t('schedulePage.delete')}
        onClose={() => setConfirmDelete(false)}
      >
        <p>{t('schedulePage.confirmDelete', { title: schedule.title })}</p>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
            {t('schedulePage.event.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-error"
            onClick={() => {
              setConfirmDelete(false)
              onDelete()
            }}
          >
            {t('schedulePage.delete')}
          </button>
        </div>
      </ChatDialog>
    </div>
  )
}

export default ScheduleHeader
