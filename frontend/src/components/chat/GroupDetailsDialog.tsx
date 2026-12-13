import { Crown, LogOut, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import {
  addMembers,
  CONVERSATION_NAME_MAX_LENGTH,
  GROUP_MAX_INVITES,
  leaveConversation,
  renameConversation,
  updateMemberRole,
  removeMember,
  deleteConversation,
  type ChatUser,
  type ConversationSummary,
} from '../../services/chatApi'
import { ApiError } from '../../services/http'
import UserAvatar from '../UserAvatar'
import ChatDialog from './ChatDialog'
import { useChat } from './chatContext'
import UserPicker from './UserPicker'

type GroupDetailsDialogProps = {
  open: boolean
  conversation: ConversationSummary
  currentUserId: number
  onClose: () => void
  onUpdated: (conversation: ConversationSummary) => void
  onLeft: (conversationId: number) => void
}

function GroupDetailsDialog({
  open,
  conversation,
  currentUserId,
  onClose,
  onUpdated,
  onLeft,
}: GroupDetailsDialogProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { blockedIds, block, unblock } = useChat()
  // Member waiting for the block confirmation
  const [confirmBlockId, setConfirmBlockId] = useState<number | null>(null)
  const [name, setName] = useState(conversation.name ?? '')
  const [toAdd, setToAdd] = useState<ChatUser[]>([])
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [busy, setBusy] = useState<
    'rename' | 'add' | 'leave' | 'block' | 'role' | 'remove' | 'delete' | null
  >(null)
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isOwner = conversation.members.some(
    (member) => member.id === currentUserId && member.role === 'OWNER',
  )

  const isAdmin = conversation.members.some(
    (member) => member.id === currentUserId && member.role === 'ADMIN',
  )

  const canManageGroup = isOwner || isAdmin
  const freeSlots = GROUP_MAX_INVITES + 1 - conversation.members.length

  const run = async (
    action: 'delete' | 'rename' | 'add' | 'leave' | 'block' | 'role' | 'remove',
    task: () => Promise<void>,
  ) => {
    setBusy(action)
    setError(null)
    try {
      await task()
    } catch (caught: unknown) {
      const status = caught instanceof ApiError ? caught.status : null
      if (status === 401) {
        navigate('/401', { replace: true })
        return
      }
      setError(
        action === 'add' && status === 403
          ? t('chatPage.newDialog.blocked')
          : // Someone else filled the group meanwhile
            action === 'add' && status === 400
            ? t('chatPage.details.full')
            : action === 'block'
              ? t('chatPage.block.error')
              : t('chatPage.details.error'),
      )
    } finally {
      setBusy(null)
    }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || trimmed === conversation.name) return

    void run('rename', async () => {
      onUpdated(await renameConversation(conversation.id, trimmed))
    })
  }

  const add = () => {
    if (toAdd.length === 0) return

    void run('add', async () => {
      onUpdated(
        await addMembers(
          conversation.id,
          toAdd.map((user) => user.id),
        ),
      )
      setToAdd([])
    })
  }

  const changeRole = (member: ConversationSummary['members'][number]) => {
    if (member.role === 'OWNER') return

    const newRole = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'

    void run('role', async () => {
      const updated = await updateMemberRole(conversation.id, member.id, newRole)

      onUpdated(updated)
    })
  }

  const remove = (member: ChatUser) => {
    void run('remove', async () => {
      const updated = await removeMember(conversation.id, member.id)

      onUpdated(updated)
      setConfirmRemoveId(null)
    })
  }

  const toggleBlock = (member: ChatUser) => {
    setBusyMemberId(member.id)
    void run('block', async () => {
      if (blockedIds.has(member.id)) await unblock(member.id)
      else await block(member)
      setConfirmBlockId(null)
    }).finally(() => setBusyMemberId(null))
  }

  const leave = () => {
    void run('leave', async () => {
      await leaveConversation(conversation.id)
      onLeft(conversation.id)
    })
  }

  const deleteGroup = () => {
    void run('delete', async () => {
      await deleteConversation(conversation.id)
      onLeft(conversation.id)
    })
  }

  return (
    <ChatDialog open={open} title={t('chatPage.details.title')} onClose={onClose}>
      <div className="flex flex-col gap-6">
        {canManageGroup && (
          <form onSubmit={rename} className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-sm">{t('chatPage.details.renameLabel')}</span>
              <input
                className="input w-full"
                value={name}
                maxLength={CONVERSATION_NAME_MAX_LENGTH}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy !== null || !name.trim() || name.trim() === conversation.name}
            >
              {busy === 'rename' && (
                <span className="loading loading-spinner loading-sm" aria-hidden="true" />
              )}
              {t('chatPage.details.save')}
            </button>
          </form>
        )}

        <section>
          <h3 className="mb-2 text-lg">
            {t('chatPage.details.members')}
            <span className="ml-2 text-sm text-base-content/50">
              {t('chatPage.membersCount', { count: conversation.members.length })}
            </span>
          </h3>
          <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
            {conversation.members.map((member) => {
              const canRemoveMember =
                member.id !== currentUserId &&
                member.role !== 'OWNER' &&
                (isOwner || (isAdmin && member.role === 'MEMBER'))
              return (
                <li key={member.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
                  <span
                    className={`size-2.5 rounded-full ${member.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
                    title={member.isOnline ? t('chatPage.online') : t('chatPage.offline')}
                  />
                  <Link
                    to={member.id === currentUserId ? '/profile' : `/users/${member.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 hover:underline"
                  >
                    <UserAvatar
                      src={member.avatar}
                      alt=""
                      className="size-9 rounded-xl bg-base-300 object-cover"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {member.username}
                      {member.id === currentUserId && (
                        <span className="ml-1 text-sm text-base-content/50">
                          ({t('chatPage.details.you')})
                        </span>
                      )}
                    </span>
                  </Link>
                  {member.role === 'OWNER' && (
                    <span className="badge badge-primary badge-outline badge-sm gap-1">
                      <Crown aria-hidden="true" className="size-3" />
                      {t('chatPage.details.owner')}
                    </span>
                  )}
                  {member.role === 'ADMIN' && (
                    <span className="badge badge-secondary badge-outline badge-sm gap-1">
                      <Crown aria-hidden="true" className="size-3" />
                      {t('chatPage.details.admin')}
                    </span>
                  )}

                  {isOwner && member.role !== 'OWNER' && (
                    <button
                      type="button"
                      className={`btn btn-xs ${
                        member.role === 'ADMIN' ? 'btn-outline' : 'btn-secondary'
                      }`}
                      disabled={busy !== null}
                      onClick={() => changeRole(member)}
                    >
                      {busy === 'role' && (
                        <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                      )}
                      {member.role === 'ADMIN'
                        ? t('chatPage.details.removeAdmin')
                        : t('chatPage.details.makeAdmin')}
                    </button>
                  )}

                  {canRemoveMember &&
                    (confirmRemoveId === member.id ? (
                      <span className="flex items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-error btn-xs"
                          disabled={busy !== null}
                          onClick={() => remove(member)}
                        >
                          {busy === 'remove' && (
                            <span
                              className="loading loading-spinner loading-xs"
                              aria-hidden="true"
                            />
                          )}
                          {t('chatPage.details.confirmRemove')}
                        </button>

                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          disabled={busy !== null}
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          {t('chatPage.newDialog.cancel')}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-error btn-outline btn-xs"
                        disabled={busy !== null}
                        onClick={() => setConfirmRemoveId(member.id)}
                      >
                        {t('chatPage.details.removeMember')}
                      </button>
                    ))}
                  {member.id !== currentUserId &&
                    (blockedIds.has(member.id) || confirmBlockId !== member.id ? (
                      <button
                        type="button"
                        className={`btn btn-xs ${blockedIds.has(member.id) ? 'btn-outline' : 'btn-ghost text-error'}`}
                        disabled={busy !== null}
                        aria-label={t(
                          blockedIds.has(member.id)
                            ? 'chatPage.block.unblockAria'
                            : 'chatPage.block.blockAria',
                          { name: member.username },
                        )}
                        onClick={() =>
                          blockedIds.has(member.id)
                            ? toggleBlock(member)
                            : setConfirmBlockId(member.id)
                        }
                      >
                        {busyMemberId === member.id && (
                          <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                        )}
                        {blockedIds.has(member.id)
                          ? t('chatPage.block.unblock')
                          : t('chatPage.block.block')}
                      </button>
                    ) : (
                      <span className="flex gap-1">
                        <button
                          type="button"
                          className="btn btn-error btn-xs"
                          disabled={busy !== null}
                          onClick={() => toggleBlock(member)}
                        >
                          {busyMemberId === member.id && (
                            <span
                              className="loading loading-spinner loading-xs"
                              aria-hidden="true"
                            />
                          )}
                          {t('chatPage.block.confirm')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          disabled={busy !== null}
                          onClick={() => setConfirmBlockId(null)}
                        >
                          {t('chatPage.newDialog.cancel')}
                        </button>
                      </span>
                    ))}
                </li>
              )
            })}
          </ul>
          {confirmBlockId !== null && (
            <p className="mt-2 text-xs text-base-content/60">{t('chatPage.block.description')}</p>
          )}
        </section>

        {canManageGroup && freeSlots > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="text-lg">{t('chatPage.details.addMembers')}</h3>
            <UserPicker
              selected={toAdd}
              onChange={setToAdd}
              excludedIds={conversation.members.map((member) => member.id)}
              max={freeSlots}
            />
            {toAdd.length > 0 && (
              <button
                type="button"
                className="btn btn-primary self-end"
                disabled={busy !== null}
                onClick={add}
              >
                {busy === 'add' && (
                  <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                )}
                {t('chatPage.details.add')}
              </button>
            )}
          </section>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="modal-action mt-0 flex-wrap items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {confirmLeave ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm">{t('chatPage.details.leaveConfirm')}</span>

                <button
                  type="button"
                  className="btn btn-error btn-sm"
                  disabled={busy !== null}
                  onClick={leave}
                >
                  {busy === 'leave' && <span className="loading loading-spinner loading-xs" />}
                  {t('chatPage.details.leave')}
                </button>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setConfirmLeave(false)}
                >
                  {t('chatPage.newDialog.cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-error"
                disabled={busy !== null}
                onClick={() => setConfirmLeave(true)}
              >
                <LogOut aria-hidden="true" className="size-4" />
                {t('chatPage.details.leave')}
              </button>
            )}

            {/* Delete the group: owner only */}
            {isOwner &&
              (confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-error">{t('chatPage.details.deleteConfirm')}</span>

                  <button
                    type="button"
                    className="btn btn-error btn-sm"
                    disabled={busy !== null}
                    onClick={deleteGroup}
                  >
                    {busy === 'delete' && <span className="loading loading-spinner loading-xs" />}
                    {t('chatPage.details.delete')}
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy !== null}
                    onClick={() => setConfirmDelete(false)}
                  >
                    {t('chatPage.newDialog.cancel')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-error btn-outline"
                  disabled={busy !== null}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t('chatPage.details.delete')}
                </button>
              ))}
          </div>

          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('chatPage.details.close')}
          </button>
        </div>
      </div>
    </ChatDialog>
  )
}

export default GroupDetailsDialog
