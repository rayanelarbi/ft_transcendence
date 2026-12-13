import { useId, useRef, useState, type FormEvent } from 'react'
import { Trash2, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { postPlannerChange, runPlannerBatch } from '../../services/plannerBatch'

type SelectedList = { id: number; title: string }
type Action = 'deleteList' | 'invite'

type Props = {
  lists: SelectedList[]
  onCompleted: (action: Action, ids: number[]) => void
}

function PlannerBulkActions({ lists, onCompleted }: Props) {
  const { t } = useTranslation()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [action, setAction] = useState<Action>('deleteList')
  const [targets, setTargets] = useState<SelectedList[]>([])
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ succeeded: number; failed: number } | null>(null)

  function open(nextAction: Action) {
    setAction(nextAction)
    setTargets(lists)
    setUsername('')
    setResult(null)
    dialog.current?.showModal()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invited = username.trim()
    if (busy || targets.length === 0 || (action === 'invite' && !invited)) return
    setBusy(true)
    const batch = await runPlannerBatch(targets, ({ id }) =>
      postPlannerChange(action, action === 'invite' ? { id, invited } : { id }),
    )
    onCompleted(
      action,
      batch.succeeded.map(({ id }) => id),
    )
    setResult({ succeeded: batch.succeeded.length, failed: batch.failed.length })
    setTargets(batch.failed)
    setBusy(false)
  }

  return (
    <div className="space-y-2 rounded-xl bg-base-200 p-3">
      <p className="text-sm text-base-content/70" aria-live="polite">
        {t('planner.bulk.selected', { count: lists.length })}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-sm"
          disabled={!lists.length || busy}
          onClick={() => open('invite')}
        >
          <UserPlus aria-hidden="true" size={16} /> {t('planner.invite')}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-error btn-sm"
          disabled={!lists.length || busy}
          onClick={() => open('deleteList')}
        >
          <Trash2 aria-hidden="true" size={16} /> {t('planner.bulk.delete')}
        </button>
      </div>
      <dialog
        ref={dialog}
        className="modal modal-bottom [&:not([open])]:hidden sm:modal-middle"
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (busy) event.preventDefault()
        }}
      >
        <form className="modal-box max-h-[85dvh] space-y-3 wrap-anywhere" onSubmit={submit}>
          <h2 id={titleId} className="text-xl">
            {t(`planner.bulk.${action}Title`)}
          </h2>
          {result && (
            <p role="status" className={result.failed ? 'text-warning' : 'text-success'}>
              {t('planner.bulk.result', result)}
            </p>
          )}
          {targets.length > 0 && (
            <>
              {action === 'deleteList' && (
                <p className="text-sm text-base-content/70">{t('planner.bulk.deleteWarning')}</p>
              )}
              <ul className="max-h-36 list-inside list-disc overflow-y-auto rounded-lg bg-base-300 p-3 text-sm">
                {targets.map((list) => (
                  <li key={list.id}>{list.title}</li>
                ))}
              </ul>
              {action === 'invite' && (
                <label className="flex flex-col gap-2">
                  <span>{t('planner.bulk.recipient')}</span>
                  <input
                    className="input w-full min-w-0"
                    name="invited"
                    required
                    maxLength={50}
                    value={username}
                    disabled={busy || result !== null}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <div className="modal-action flex-wrap">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              {t('ImportExport.common.close')}
            </button>
            {targets.length > 0 && (
              <button
                type="submit"
                className={`btn ${action === 'invite' ? 'btn-primary' : 'btn-error'}`}
                disabled={busy || (action === 'invite' && !username.trim())}
              >
                {busy && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
                {t(
                  result
                    ? 'planner.bulk.retry'
                    : action === 'invite'
                      ? 'planner.invite'
                      : 'planner.bulk.delete',
                )}
              </button>
            )}
          </div>
        </form>
      </dialog>
    </div>
  )
}

export default PlannerBulkActions
