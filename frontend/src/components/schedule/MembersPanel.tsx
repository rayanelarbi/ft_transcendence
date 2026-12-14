import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ScheduleDetail, ScheduleMember } from '../../services/scheduleApi'
import UserAvatar from '../UserAvatar'

export type AddMemberResult = 'added' | 'user_not_found' | 'blocked' | 'error'

type MembersPanelProps = {
  schedule: ScheduleDetail
  myId: number | null
  onAdd: (username: string, canEdit: boolean) => Promise<AddMemberResult>
  onSetCanEdit: (member: ScheduleMember, canEdit: boolean) => void
  onRemove: (userId: number) => void
}

// The owner and members of a schedule. The owner adds and removes members and
// decides who can edit; a member can leave.
function MembersPanel({ schedule, myId, onAdd, onSetCanEdit, onRemove }: MembersPanelProps) {
  const { t } = useTranslation()
  const [username, setUsername] = useState('')
  const [canEdit, setCanEdit] = useState(false)
  const [result, setResult] = useState<AddMemberResult | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const isOwner = schedule.access === 'owner'

  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!username.trim()) return
    setIsAdding(true)
    const outcome = await onAdd(username.trim(), canEdit)
    setIsAdding(false)
    setResult(outcome)
    if (outcome === 'added') setUsername('')
  }

  return (
    <section className="rounded-xl bg-base-200 p-3 flex flex-col gap-3">
      <h2 className="font-bold">{t('schedulePage.members.title')}</h2>

      <ul className="flex flex-col gap-2">
        <li className="flex items-center gap-2">
          <UserAvatar
            src={schedule.owner.avatar}
            alt=""
            className="size-7 rounded-full object-cover"
          />
          <span className="flex-1 truncate text-sm">{schedule.owner.username}</span>
          <span className="badge badge-sm">{t('schedulePage.access.owner')}</span>
        </li>
        {schedule.members.map((member) => (
          <li key={member.userId} className="flex items-center gap-2">
            <UserAvatar src={member.avatar} alt="" className="size-7 rounded-full object-cover" />
            <span className="flex-1 truncate text-sm">{member.username}</span>
            {isOwner ? (
              <>
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-xs"
                    checked={member.canEdit}
                    onChange={(event) => onSetCanEdit(member, event.target.checked)}
                  />
                  {t('schedulePage.members.canEdit')}
                </label>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs text-error"
                  aria-label={t('schedulePage.members.remove', { name: member.username })}
                  onClick={() => onRemove(member.userId)}
                >
                  ✕
                </button>
              </>
            ) : (
              <span className="badge badge-sm badge-ghost">
                {t(member.canEdit ? 'schedulePage.access.editor' : 'schedulePage.access.member')}
              </span>
            )}
          </li>
        ))}
      </ul>

      {isOwner && (
        <form className="flex flex-col gap-2" onSubmit={add}>
          <input
            className="input input-sm w-full"
            placeholder={t('schedulePage.members.username')}
            aria-label={t('schedulePage.members.username')}
            value={username}
            onChange={(event) => {
              setUsername(event.target.value)
              setResult(null)
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                className="checkbox checkbox-xs"
                checked={canEdit}
                onChange={(event) => setCanEdit(event.target.checked)}
              />
              {t('schedulePage.members.canEdit')}
            </label>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isAdding || !username.trim()}
            >
              {t('schedulePage.members.add')}
            </button>
          </div>
          {result && result !== 'added' && (
            <p role="alert" className="text-xs text-error">
              {t(`schedulePage.members.errors.${result}`)}
            </p>
          )}
        </form>
      )}

      {!isOwner && myId !== null && schedule.members.some((member) => member.userId === myId) && (
        <button
          type="button"
          className="btn btn-ghost btn-sm text-error"
          onClick={() => onRemove(myId)}
        >
          {t('schedulePage.members.leave')}
        </button>
      )}
    </section>
  )
}

export default MembersPanel
