import { Container, ExternalLink, Search, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import AdminUserDirectory from '../components/AdminUserDirectory'
import {
  ADMIN_PAGE_SIZE,
  deleteAdminUser,
  listAdminUsers,
  revokeAdminUserSession,
  setAdminUserRole,
  updateAdminUser,
  type AdminUser,
  type AdminUserChanges,
} from '../services/adminApi'
import { ApiError, isAbortError } from '../services/http'
import { getCurrentUser, notifyRoleChanged, type UserRole } from '../services/userApi'

type Feedback = { kind: 'success' | 'error'; message: string } | null

const SEARCH_DELAY_MS = 300

type EditForm = { username: string; firstName: string; lastName: string; resetAvatar: boolean }

function toEditForm(user: AdminUser): EditForm {
  return {
    username: user.username,
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    resetAvatar: false,
  }
}

// Only the fields the admin changed are sent
function changedFields(user: AdminUser, form: EditForm): AdminUserChanges {
  const changes: AdminUserChanges = {}
  if (form.username !== user.username) changes.username = form.username
  if (form.firstName.trim() !== (user.firstName ?? '')) changes.firstName = form.firstName.trim()
  if (form.lastName.trim() !== (user.lastName ?? '')) changes.lastName = form.lastName.trim()
  if (form.resetAvatar) changes.resetAvatar = true
  return changes
}

const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403

function Admin() {
  const { t } = useTranslation()
  const editTitleId = useId()
  const deleteTitleId = useId()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [loadError, setLoadError] = useState(false)
  // 403 from an /admin route: this account lost the ADMIN role while the page was open
  const [noLongerAdmin, setNoLongerAdmin] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  // The list is loading until the answer to the current request has arrived
  const requestKey = `${query}\n${page}\n${reloadKey}`
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const loading = loadedKey !== requestKey
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [busyUserId, setBusyUserId] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [pendingDelete, setPendingDelete] = useState<AdminUser | null>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const [pendingEdit, setPendingEdit] = useState<AdminUser | null>(null)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editError, setEditError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const editDialog = useRef<HTMLDialogElement>(null)

  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))

  // The header hides its Admin link once it reloads the role
  useEffect(() => {
    if (noLongerAdmin) notifyRoleChanged()
  }, [noLongerAdmin])

  useEffect(() => {
    getCurrentUser()
      .then((user) => setCurrentUserId(user.id))
      .catch(() => {})
  }, [])

  // Waits for the admin to stop typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search)
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    listAdminUsers(query, page, controller.signal)
      .then((result) => {
        setUsers(result.users)
        setTotal(result.total)
        setLoadError(false)
        setLoadedKey(requestKey)
      })
      .catch((error) => {
        if (isAbortError(error)) return
        if (isForbidden(error)) setNoLongerAdmin(true)
        setLoadError(true)
        setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [query, page, requestKey])

  const runAction = useCallback(
    async (user: AdminUser, action: () => Promise<unknown>, successMessage: string) => {
      setBusyUserId(user.id)
      setFeedback(null)
      try {
        await action()
        setFeedback({ kind: 'success', message: successMessage })
        return true
      } catch (error) {
        if (isForbidden(error)) setNoLongerAdmin(true)
        else setFeedback({ kind: 'error', message: t('adminPage.actionError') })
        return false
      } finally {
        setBusyUserId(null)
      }
    },
    [t],
  )

  const changeRole = async (user: AdminUser, role: UserRole) => {
    const done = await runAction(
      user,
      () => setAdminUserRole(user.id, role),
      t('adminPage.roleChanged', { username: user.username, role: t(`adminPage.roles.${role}`) }),
    )
    if (done) setUsers((current) => current.map((u) => (u.id === user.id ? { ...u, role } : u)))
  }

  const revoke = (user: AdminUser) =>
    runAction(
      user,
      () => revokeAdminUserSession(user.id),
      t('adminPage.revoked', { username: user.username }),
    )

  const askEdit = (user: AdminUser) => {
    setPendingEdit(user)
    setEditForm(toEditForm(user))
    setEditError(null)
    editDialog.current?.showModal()
  }

  const updateEditForm = (changes: Partial<EditForm>) =>
    setEditForm((current) => (current ? { ...current, ...changes } : current))

  const submitEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const user = pendingEdit
    if (!user || !editForm) return
    const changes = changedFields(user, editForm)
    if (Object.keys(changes).length === 0) {
      editDialog.current?.close()
      return
    }
    setSaving(true)
    setEditError(null)
    try {
      const updated = await updateAdminUser(user.id, changes)
      if ('status' in updated) {
        setEditError(t('adminPage.editTaken'))
        return
      }
      setUsers((current) => current.map((u) => (u.id === updated.id ? updated : u)))
      setFeedback({
        kind: 'success',
        message: t('adminPage.edited', { username: updated.username }),
      })
      editDialog.current?.close()
    } catch (error) {
      if (isForbidden(error)) {
        editDialog.current?.close()
        setNoLongerAdmin(true)
        return
      }
      // The dialog stays open so the admin can fix the field
      setEditError(t('adminPage.actionError'))
    } finally {
      setSaving(false)
    }
  }

  const askDelete = (user: AdminUser) => {
    setPendingDelete(user)
    deleteDialog.current?.showModal()
  }

  const confirmDelete = async () => {
    const user = pendingDelete
    deleteDialog.current?.close()
    if (!user) return
    const done = await runAction(
      user,
      () => deleteAdminUser(user.id),
      t('adminPage.deleted', { username: user.username }),
    )
    if (done) {
      // The last user of a page is gone: go back one page
      if (users.length === 1 && page > 1) setPage(page - 1)
      else setReloadKey((key) => key + 1)
    }
  }

  if (noLongerAdmin) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div role="alert" className="alert alert-warning flex flex-wrap justify-between gap-3">
          <span>{t('adminPage.noLongerAdmin')}</span>
          <Link to="/" replace className="btn btn-sm">
            {t('adminPage.backHome')}
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-3 text-3xl sm:text-4xl">
            <ShieldCheck aria-hidden="true" className="size-8 shrink-0 text-primary" />
            <span className="min-w-0 wrap-anywhere">{t('adminPage.title')}</span>
          </h1>
          <p className="mt-2 text-base-content/60">{t('adminPage.subtitle')}</p>
        </div>
        <label className="input input-bordered flex w-full min-w-0 items-center gap-2 sm:w-80 sm:shrink-0">
          <Search aria-hidden="true" className="size-4 shrink-0 opacity-60" />
          <input
            type="search"
            className="min-w-0 grow"
            name="adminSearch"
            aria-label={t('adminPage.searchLabel')}
            placeholder={t('adminPage.searchPlaceholder')}
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </header>

      <a
        href="/portainer/"
        target="_blank"
        rel="noopener noreferrer"
        className="mb-6 flex items-center gap-4 rounded-2xl border border-base-content/10 bg-base-200 p-4 transition-colors hover:bg-base-300"
      >
        <Container aria-hidden="true" className="size-8 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t('adminPage.portainer.title')}</p>
          <p className="text-sm text-base-content/60">{t('adminPage.portainer.description')}</p>
        </div>
        <ExternalLink aria-hidden="true" className="size-5 shrink-0 opacity-60" />
      </a>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`alert mb-4 ${feedback.kind === 'error' ? 'alert-error' : 'alert-success'}`}
        >
          <span className="min-w-0 wrap-anywhere">{feedback.message}</span>
        </div>
      )}

      <section className="rounded-2xl border border-base-content/10 bg-base-200">
        <div className="flex items-center justify-between border-b border-base-content/10 px-4 py-3">
          <span className="text-sm text-base-content/70">
            {t('adminPage.total', { count: total })}
          </span>
          {loading && <span className="loading loading-spinner loading-sm text-primary" />}
        </div>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <p>{t('adminPage.loadError')}</p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              {t('adminPage.retry')}
            </button>
          </div>
        ) : !loading && users.length === 0 ? (
          <p className="px-4 py-12 text-center text-base-content/60">{t('adminPage.empty')}</p>
        ) : (
          <AdminUserDirectory
            users={users}
            currentUserId={currentUserId}
            busyUserId={busyUserId}
            onChangeRole={changeRole}
            onEdit={askEdit}
            onRevoke={revoke}
            onDelete={askDelete}
          />
        )}

        {pages > 1 && (
          <div className="grid grid-cols-2 items-center gap-2 border-t border-base-content/10 p-3 sm:grid-cols-[auto_1fr_auto]">
            <span className="col-span-2 text-center text-sm text-base-content/70 sm:col-span-1 sm:col-start-2 sm:row-start-1">
              {t('adminPage.page', { page, pages })}
            </span>
            <button
              type="button"
              className="btn min-h-11 sm:col-start-1 sm:row-start-1"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
            >
              {t('adminPage.previous')}
            </button>
            <button
              type="button"
              className="btn min-h-11 sm:col-start-3 sm:row-start-1"
              disabled={page >= pages || loading}
              onClick={() => setPage(page + 1)}
            >
              {t('adminPage.next')}
            </button>
          </div>
        )}
      </section>

      <dialog
        ref={editDialog}
        className="modal modal-bottom [&:not([open])]:hidden sm:modal-middle"
        aria-labelledby={editTitleId}
        onClose={() => {
          setPendingEdit(null)
          setEditForm(null)
        }}
      >
        <div className="modal-box max-h-[85dvh] min-w-0 p-4 wrap-anywhere sm:p-6">
          <h2 id={editTitleId} className="text-xl">
            {t('adminPage.editForm.title', { username: pendingEdit?.username ?? '' })}
          </h2>
          {editForm && (
            <form className="flex flex-col gap-3 pt-4" onSubmit={submitEdit}>
              <label className="form-control w-full">
                <span className="label-text mb-1">{t('adminPage.editForm.username')}</span>
                <input
                  type="text"
                  className="input input-bordered w-full"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9_\-]+"
                  title={t('adminPage.editForm.usernameHint')}
                  value={editForm.username}
                  onChange={(event) => updateEditForm({ username: event.target.value })}
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="form-control w-full">
                  <span className="label-text mb-1">{t('adminPage.editForm.firstName')}</span>
                  <input
                    type="text"
                    className="input input-bordered w-full"
                    maxLength={50}
                    value={editForm.firstName}
                    onChange={(event) => updateEditForm({ firstName: event.target.value })}
                  />
                </label>
                <label className="form-control w-full">
                  <span className="label-text mb-1">{t('adminPage.editForm.lastName')}</span>
                  <input
                    type="text"
                    className="input input-bordered w-full"
                    maxLength={50}
                    value={editForm.lastName}
                    onChange={(event) => updateEditForm({ lastName: event.target.value })}
                  />
                </label>
              </div>
              <dl className="rounded-lg border border-base-content/10 p-3">
                <dt className="text-sm text-base-content/60">{t('adminPage.editForm.email')}</dt>
                <dd className="mt-1">{pendingEdit?.email}</dd>
                <dd className="mt-1 text-xs text-base-content/60">
                  {t('adminPage.editForm.emailHint')}
                </dd>
              </dl>
              <label className="flex cursor-pointer items-start gap-3 py-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm shrink-0"
                  checked={editForm.resetAvatar}
                  onChange={(event) => updateEditForm({ resetAvatar: event.target.checked })}
                />
                <span className="label-text">{t('adminPage.editForm.resetAvatar')}</span>
              </label>
              {editError && (
                <div role="alert" className="alert alert-error">
                  <span>{editError}</span>
                </div>
              )}
              <div className="modal-action flex-col sm:flex-row">
                <button type="button" className="btn" onClick={() => editDialog.current?.close()}>
                  {t('adminPage.editForm.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving && <span className="loading loading-spinner loading-sm" />}
                  {t('adminPage.editForm.save')}
                </button>
              </div>
            </form>
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label={t('adminPage.editForm.cancel')} />
        </form>
      </dialog>

      <dialog
        ref={deleteDialog}
        className="modal modal-bottom [&:not([open])]:hidden sm:modal-middle"
        aria-labelledby={deleteTitleId}
        onClose={() => setPendingDelete(null)}
      >
        <div className="modal-box max-h-[85dvh] min-w-0 p-4 wrap-anywhere sm:p-6">
          <h2 id={deleteTitleId} className="text-xl">
            {t('adminPage.confirmDelete.title')}
          </h2>
          <p className="py-4 text-base-content/70">
            {t('adminPage.confirmDelete.description', { username: pendingDelete?.username ?? '' })}
          </p>
          <div className="modal-action flex-col sm:flex-row">
            <button type="button" className="btn" onClick={() => deleteDialog.current?.close()}>
              {t('adminPage.confirmDelete.cancel')}
            </button>
            <button type="button" className="btn btn-error" onClick={confirmDelete}>
              {t('adminPage.confirmDelete.confirm')}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label={t('adminPage.confirmDelete.cancel')} />
        </form>
      </dialog>
    </main>
  )
}

export default Admin
