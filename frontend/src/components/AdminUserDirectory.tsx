import { LogOut, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from '../services/adminApi'
import type { UserRole } from '../services/userApi'
import UserAvatar from './UserAvatar'

type Props = {
  users: AdminUser[]
  currentUserId: number | null
  busyUserId: number | null
  onChangeRole: (user: AdminUser, role: UserRole) => void
  onEdit: (user: AdminUser) => void
  onRevoke: (user: AdminUser) => void
  onDelete: (user: AdminUser) => void
}

function AdminUserDirectory({
  users,
  currentUserId,
  busyUserId,
  onChangeRole,
  onEdit,
  onRevoke,
  onDelete,
}: Props) {
  const { t, i18n } = useTranslation()
  const columns = ['user', 'email', 'role', 'status', 'lastSeen', 'actions'] as const
  const actions = [
    { key: 'edit', icon: Pencil, run: onEdit },
    { key: 'revoke', icon: LogOut, run: onRevoke },
    { key: 'delete', icon: Trash2, run: onDelete },
  ] as const
  const isDisabled = (user: AdminUser) =>
    currentUserId === null || user.id === currentUserId || user.id === busyUserId

  const identity = (user: AdminUser) => (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar
        src={user.avatar}
        alt=""
        className="size-10 shrink-0 rounded-xl bg-base-300 object-cover"
      />
      <div className="min-w-0 wrap-anywhere">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">{user.username}</span>
          {user.id === currentUserId && (
            <span className="badge badge-ghost badge-sm">{t('adminPage.you')}</span>
          )}
        </div>
        {user.login42 && <p className="text-xs text-base-content/60">42 · {user.login42}</p>}
      </div>
    </div>
  )

  const roleSelect = (user: AdminUser) => (
    <select
      className="select select-bordered min-w-0 max-w-full lg:select-sm"
      aria-label={t('adminPage.roleLabel', { username: user.username })}
      value={user.role}
      disabled={isDisabled(user)}
      onChange={(event) => onChangeRole(user, event.target.value as UserRole)}
    >
      <option value="USER">{t('adminPage.roles.USER')}</option>
      <option value="ADMIN">{t('adminPage.roles.ADMIN')}</option>
    </select>
  )

  const status = (user: AdminUser) => {
    const key = user.login42 ? 'intra' : user.emailVerified ? 'verified' : 'unverified'
    const color = { intra: 'badge-info', verified: 'badge-success', unverified: 'badge-warning' }[
      key
    ]
    return (
      <span
        className={`badge badge-outline badge-sm h-auto max-w-full py-0.5 wrap-anywhere ${color}`}
      >
        {t(`adminPage.status.${key}`)}
      </span>
    )
  }

  const lastSeen = (user: AdminUser) =>
    user.lastSeenAt
      ? new Date(user.lastSeenAt).toLocaleString(i18n.language, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : t('adminPage.never')

  const actionButtons = (user: AdminUser, compact: boolean) =>
    actions.map(({ key, icon: Icon, run }) => (
      <button
        key={key}
        type="button"
        className={`btn btn-ghost ${compact ? 'btn-sm btn-square' : 'h-auto min-h-11 max-w-full justify-start py-2 text-sm whitespace-normal wrap-anywhere'} ${key === 'delete' ? 'text-error' : ''}`}
        title={t(`adminPage.${key}`)}
        aria-label={`${t(`adminPage.${key}`)} (${user.username})`}
        disabled={isDisabled(user)}
        onClick={() => run(user)}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {!compact && t(`adminPage.${key}`)}
      </button>
    ))

  return (
    <>
      <ul className="grid gap-3 p-3 sm:grid-cols-2 lg:hidden">
        {users.map((user) => (
          <li
            key={user.id}
            className="min-w-0 rounded-xl border border-base-content/10 bg-base-300/30 p-3"
          >
            {identity(user)}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2 min-w-0">
                <dt className="text-xs text-base-content/60">{t('adminPage.columns.email')}</dt>
                <dd className="mt-1 wrap-anywhere">{user.email}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-base-content/60">{t('adminPage.columns.role')}</dt>
                <dd className="mt-1">{roleSelect(user)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-base-content/60">{t('adminPage.columns.status')}</dt>
                <dd className="mt-2">{status(user)}</dd>
              </div>
              <div className="col-span-2 min-w-0">
                <dt className="text-xs text-base-content/60">{t('adminPage.columns.lastSeen')}</dt>
                <dd className="mt-1 wrap-anywhere">{lastSeen(user)}</dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-1 border-t border-base-content/10 pt-2">
              {actionButtons(user, false)}
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden max-w-full overflow-x-auto lg:block">
        <table className="table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={column === 'actions' ? 'text-right' : undefined}
                >
                  {t(`adminPage.columns.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{identity(user)}</td>
                <td className="max-w-56 wrap-anywhere">{user.email}</td>
                <td>{roleSelect(user)}</td>
                <td>{status(user)}</td>
                <td className="text-sm text-base-content/70">{lastSeen(user)}</td>
                <td>
                  <div className="flex justify-end gap-1">{actionButtons(user, true)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default AdminUserDirectory
