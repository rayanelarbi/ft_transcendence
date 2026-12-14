import { Globe, Lock } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScheduleSummary, Visibility } from '../../services/scheduleApi'

type SchedulePickerProps = {
  schedules: ScheduleSummary[] | null
  selectedId: number | null
  onSelect: (scheduleId: number) => void
  onCreate: (title: string, visibility: Visibility) => Promise<void>
}

// The schedules the user can open, and a form to create one
function SchedulePicker({ schedules, selectedId, onSelect, onCreate }: SchedulePickerProps) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('PRIVATE')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState(false)

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    setIsCreating(true)
    setError(false)
    try {
      await onCreate(title.trim(), visibility)
      setTitle('')
    } catch {
      setError(true)
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <section className="rounded-xl bg-base-200 p-3 flex flex-col gap-3">
      <h2 className="font-bold">{t('schedulePage.schedules')}</h2>

      {schedules === null ? (
        <span className="loading loading-dots loading-sm" />
      ) : schedules.length === 0 ? (
        <p className="text-sm text-base-content/70">{t('schedulePage.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {schedules.map((schedule) => (
            <li key={schedule.id}>
              <button
                type="button"
                onClick={() => onSelect(schedule.id)}
                aria-current={schedule.id === selectedId ? 'page' : undefined}
                className={`w-full rounded-lg px-2 py-1.5 text-left ${schedule.id === selectedId ? 'bg-primary/10 text-primary' : 'hover:bg-base-300'}`}
              >
                <span className="flex items-center gap-1 font-semibold">
                  {schedule.visibility === 'PUBLIC' ? (
                    <Globe
                      aria-label={t('schedulePage.visibility.PUBLIC')}
                      className="size-3.5 shrink-0"
                    />
                  ) : (
                    <Lock
                      aria-label={t('schedulePage.visibility.PRIVATE')}
                      className="size-3.5 shrink-0"
                    />
                  )}
                  <span className="truncate">{schedule.title}</span>
                </span>
                {schedule.access !== 'owner' && (
                  <span className="block truncate text-xs text-base-content/60">
                    {t('schedulePage.ownedBy', { name: schedule.owner.username })}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="flex flex-col gap-2 border-t border-base-content/10 pt-3" onSubmit={create}>
        <input
          className="input input-sm w-full"
          maxLength={60}
          placeholder={t('schedulePage.newSchedule')}
          aria-label={t('schedulePage.newSchedule')}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            className="select select-sm max-w-full"
            value={visibility}
            aria-label={t('schedulePage.visibility.label')}
            onChange={(event) => setVisibility(event.target.value as Visibility)}
          >
            <option value="PRIVATE">{t('schedulePage.visibility.PRIVATE')}</option>
            <option value="PUBLIC">{t('schedulePage.visibility.PUBLIC')}</option>
          </select>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={isCreating || !title.trim()}
          >
            {t('schedulePage.create')}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-error">
            {t('schedulePage.createError')}
          </p>
        )}
      </form>
    </section>
  )
}

export default SchedulePicker
