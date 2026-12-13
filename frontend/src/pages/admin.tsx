import { Container, ExternalLink, LogOut, Pencil, Search, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ADMIN_PAGE_SIZE,
  deleteAdminUser,
  listAdminUsers,
  revokeAdminUserSession,
  setAdminUserRole,
  updateAdminUser,
  type AdminUser,
  type AdminUserChanges,
} from "../services/adminApi";
import { ApiError, isAbortError } from "../services/http";
import { getCurrentUser, type UserRole } from "../services/userApi";

type Feedback = { kind: "success" | "error"; message: string } | null;

const SEARCH_DELAY_MS = 300;

type EditForm = { username: string; firstName: string; lastName: string; resetAvatar: boolean };

function toEditForm(user: AdminUser): EditForm {
  return {
    username: user.username,
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    resetAvatar: false,
  };
}

// Only the fields the admin changed are sent
function changedFields(user: AdminUser, form: EditForm): AdminUserChanges {
  const changes: AdminUserChanges = {};
  if (form.username !== user.username) changes.username = form.username;
  if (form.firstName.trim() !== (user.firstName ?? "")) changes.firstName = form.firstName.trim();
  if (form.lastName.trim() !== (user.lastName ?? "")) changes.lastName = form.lastName.trim();
  if (form.resetAvatar) changes.resetAvatar = true;
  return changes;
}

function Admin() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // The list is loading until the answer to the current request has arrived
  const requestKey = `${query}\n${page}\n${reloadKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminUser | null>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const [pendingEdit, setPendingEdit] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editDialog = useRef<HTMLDialogElement>(null);

  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));

  useEffect(() => {
    getCurrentUser()
      .then((user) => setCurrentUserId(user.id))
      .catch(() => {});
  }, []);

  // Waits for the admin to stop typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    listAdminUsers(query, page, controller.signal)
      .then((result) => {
        setUsers(result.users);
        setTotal(result.total);
        setLoadError(false);
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (isAbortError(error)) return;
        setLoadError(true);
        setLoadedKey(requestKey);
      });
    return () => controller.abort();
  }, [query, page, requestKey]);

  const runAction = useCallback(
    async (user: AdminUser, action: () => Promise<unknown>, successMessage: string) => {
      setBusyUserId(user.id);
      setFeedback(null);
      try {
        await action();
        setFeedback({ kind: "success", message: successMessage });
        return true;
      } catch {
        setFeedback({ kind: "error", message: t("adminPage.actionError") });
        return false;
      } finally {
        setBusyUserId(null);
      }
    },
    [t],
  );

  const changeRole = async (user: AdminUser, role: UserRole) => {
    const done = await runAction(
      user,
      () => setAdminUserRole(user.id, role),
      t("adminPage.roleChanged", { username: user.username, role: t(`adminPage.roles.${role}`) }),
    );
    if (done)
      setUsers((current) => current.map((u) => (u.id === user.id ? { ...u, role } : u)));
  };

  const revoke = (user: AdminUser) =>
    runAction(
      user,
      () => revokeAdminUserSession(user.id),
      t("adminPage.revoked", { username: user.username }),
    );

  const askEdit = (user: AdminUser) => {
    setPendingEdit(user);
    setEditForm(toEditForm(user));
    setEditError(null);
    editDialog.current?.showModal();
  };

  const updateEditForm = (changes: Partial<EditForm>) =>
    setEditForm((current) => (current ? { ...current, ...changes } : current));

  const submitEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const user = pendingEdit;
    if (!user || !editForm) return;
    const changes = changedFields(user, editForm);
    if (Object.keys(changes).length === 0) {
      editDialog.current?.close();
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const updated = await updateAdminUser(user.id, changes);
      setUsers((current) => current.map((u) => (u.id === updated.id ? updated : u)));
      setFeedback({ kind: "success", message: t("adminPage.edited", { username: updated.username }) });
      editDialog.current?.close();
    } catch (error) {
      // The dialog stays open so the admin can fix the field
      setEditError(t(error instanceof ApiError && error.status === 409 ? "adminPage.editTaken" : "adminPage.actionError"));
    } finally {
      setSaving(false);
    }
  };

  const askDelete = (user: AdminUser) => {
    setPendingDelete(user);
    deleteDialog.current?.showModal();
  };

  const confirmDelete = async () => {
    const user = pendingDelete;
    deleteDialog.current?.close();
    if (!user) return;
    const done = await runAction(
      user,
      () => deleteAdminUser(user.id),
      t("adminPage.deleted", { username: user.username }),
    );
    if (done) {
      // The last user of a page is gone: go back one page
      if (users.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((key) => key + 1);
    }
  };

  const formatLastSeen = (value: string | null) =>
    value
      ? new Date(value).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })
      : t("adminPage.never");

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl sm:text-4xl">
            <ShieldCheck aria-hidden="true" className="size-8 text-primary" />
            {t("adminPage.title")}
          </h1>
          <p className="mt-2 text-base-content/60">{t("adminPage.subtitle")}</p>
        </div>
        <label className="input input-bordered flex w-full items-center gap-2 sm:w-80">
          <Search aria-hidden="true" className="size-4 opacity-60" />
          <input
            type="search"
            className="grow"
            aria-label={t("adminPage.searchLabel")}
            placeholder={t("adminPage.searchPlaceholder")}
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
          <p className="font-semibold">{t("adminPage.portainer.title")}</p>
          <p className="text-sm text-base-content/60">{t("adminPage.portainer.description")}</p>
        </div>
        <ExternalLink aria-hidden="true" className="size-5 shrink-0 opacity-60" />
      </a>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`alert mb-4 ${feedback.kind === "error" ? "alert-error" : "alert-success"}`}
        >
          <span>{feedback.message}</span>
        </div>
      )}

      <section className="rounded-2xl border border-base-content/10 bg-base-200">
        <div className="flex items-center justify-between border-b border-base-content/10 px-4 py-3">
          <span className="text-sm text-base-content/70">
            {t("adminPage.total", { count: total })}
          </span>
          {loading && <span className="loading loading-spinner loading-sm text-primary" />}
        </div>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <p>{t("adminPage.loadError")}</p>
            <button type="button" className="btn btn-sm" onClick={() => setReloadKey((key) => key + 1)}>
              {t("adminPage.retry")}
            </button>
          </div>
        ) : !loading && users.length === 0 ? (
          <p className="px-4 py-12 text-center text-base-content/60">{t("adminPage.empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("adminPage.columns.user")}</th>
                  <th>{t("adminPage.columns.email")}</th>
                  <th>{t("adminPage.columns.role")}</th>
                  <th>{t("adminPage.columns.status")}</th>
                  <th>{t("adminPage.columns.lastSeen")}</th>
                  <th className="text-right">{t("adminPage.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const busy = busyUserId === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <img src={user.avatar} alt="" className="size-9 shrink-0 rounded-xl bg-base-300 object-cover" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {user.username}
                              {isSelf && (
                                <span className="badge badge-ghost badge-sm ml-2">{t("adminPage.you")}</span>
                              )}
                            </p>
                            {user.login42 && (
                              <p className="truncate text-xs text-base-content/60">42 · {user.login42}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="max-w-56 truncate">{user.email}</td>
                      <td>
                        <select
                          className="select select-bordered select-sm"
                          aria-label={t("adminPage.roleLabel", { username: user.username })}
                          value={user.role}
                          disabled={isSelf || busy}
                          onChange={(event) => changeRole(user, event.target.value as UserRole)}
                        >
                          <option value="USER">{t("adminPage.roles.USER")}</option>
                          <option value="ADMIN">{t("adminPage.roles.ADMIN")}</option>
                        </select>
                      </td>
                      <td>
                        {user.login42 ? (
                          <span className="badge badge-info badge-outline badge-sm">{t("adminPage.status.intra")}</span>
                        ) : user.emailVerified ? (
                          <span className="badge badge-success badge-outline badge-sm">{t("adminPage.status.verified")}</span>
                        ) : (
                          <span className="badge badge-warning badge-outline badge-sm">{t("adminPage.status.unverified")}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-sm text-base-content/70">{formatLastSeen(user.lastSeenAt)}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title={t("adminPage.edit")}
                            aria-label={`${t("adminPage.edit")} (${user.username})`}
                            disabled={isSelf || busy}
                            onClick={() => askEdit(user)}
                          >
                            <Pencil aria-hidden="true" className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title={t("adminPage.revoke")}
                            aria-label={`${t("adminPage.revoke")} (${user.username})`}
                            disabled={isSelf || busy}
                            onClick={() => revoke(user)}
                          >
                            <LogOut aria-hidden="true" className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-error"
                            title={t("adminPage.delete")}
                            aria-label={`${t("adminPage.delete")} (${user.username})`}
                            disabled={isSelf || busy}
                            onClick={() => askDelete(user)}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-base-content/10 px-4 py-3">
            <button
              type="button"
              className="btn btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
            >
              {t("adminPage.previous")}
            </button>
            <span className="text-sm text-base-content/70">{t("adminPage.page", { page, pages })}</span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={page >= pages || loading}
              onClick={() => setPage(page + 1)}
            >
              {t("adminPage.next")}
            </button>
          </div>
        )}
      </section>

      <dialog
        ref={editDialog}
        className="modal"
        onClose={() => {
          setPendingEdit(null);
          setEditForm(null);
        }}
      >
        <div className="modal-box">
          <h2 className="text-lg font-semibold">
            {t("adminPage.editForm.title", { username: pendingEdit?.username ?? "" })}
          </h2>
          {editForm && (
            <form className="flex flex-col gap-3 pt-4" onSubmit={submitEdit}>
              <label className="form-control w-full">
                <span className="label-text mb-1">{t("adminPage.editForm.username")}</span>
                <input
                  type="text"
                  className="input input-bordered w-full"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9_\-]+"
                  title={t("adminPage.editForm.usernameHint")}
                  value={editForm.username}
                  onChange={(event) => updateEditForm({ username: event.target.value })}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="form-control w-full">
                  <span className="label-text mb-1">{t("adminPage.editForm.firstName")}</span>
                  <input
                    type="text"
                    className="input input-bordered w-full"
                    maxLength={50}
                    value={editForm.firstName}
                    onChange={(event) => updateEditForm({ firstName: event.target.value })}
                  />
                </label>
                <label className="form-control w-full">
                  <span className="label-text mb-1">{t("adminPage.editForm.lastName")}</span>
                  <input
                    type="text"
                    className="input input-bordered w-full"
                    maxLength={50}
                    value={editForm.lastName}
                    onChange={(event) => updateEditForm({ lastName: event.target.value })}
                  />
                </label>
              </div>
              <label className="form-control w-full">
                <span className="label-text mb-1">{t("adminPage.editForm.email")}</span>
                <input
                  type="email"
                  className="input input-bordered w-full"
                  value={pendingEdit?.email ?? ""}
                  disabled
                  readOnly
                />
                <span className="label-text-alt mt-1 text-base-content/60">{t("adminPage.editForm.emailHint")}</span>
              </label>
              <label className="label cursor-pointer justify-start gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={editForm.resetAvatar}
                  onChange={(event) => updateEditForm({ resetAvatar: event.target.checked })}
                />
                <span className="label-text">{t("adminPage.editForm.resetAvatar")}</span>
              </label>
              {editError && (
                <div role="alert" className="alert alert-error">
                  <span>{editError}</span>
                </div>
              )}
              <div className="modal-action">
                <button type="button" className="btn" onClick={() => editDialog.current?.close()}>
                  {t("adminPage.editForm.cancel")}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving && <span className="loading loading-spinner loading-sm" />}
                  {t("adminPage.editForm.save")}
                </button>
              </div>
            </form>
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label={t("adminPage.editForm.cancel")} />
        </form>
      </dialog>

      <dialog ref={deleteDialog} className="modal" onClose={() => setPendingDelete(null)}>
        <div className="modal-box">
          <h2 className="text-lg font-semibold">{t("adminPage.confirmDelete.title")}</h2>
          <p className="py-4 text-base-content/70">
            {t("adminPage.confirmDelete.description", { username: pendingDelete?.username ?? "" })}
          </p>
          <div className="modal-action">
            <button type="button" className="btn" onClick={() => deleteDialog.current?.close()}>
              {t("adminPage.confirmDelete.cancel")}
            </button>
            <button type="button" className="btn btn-error" onClick={confirmDelete}>
              {t("adminPage.confirmDelete.confirm")}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label={t("adminPage.confirmDelete.cancel")} />
        </form>
      </dialog>
    </main>
  );
}

export default Admin;
