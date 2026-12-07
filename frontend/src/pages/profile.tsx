import {
  AtSign,
  BadgeCheck,
  Hash,
  Mail,
  Pencil,
  RotateCcw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import UserAvatar from "../components/UserAvatar";
import PrivacyPolicy from "../components/PrivacyPolicy";
import TermsOfUse from "../components/TermsOfUse";
import {
  getCurrentUser,
  resetCurrentAvatar,
  updateCurrentAvatar,
  updateCurrentUsername,
  UserApiError,
  type CurrentUser,
} from "../services/userApi";

function Profile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [legalPage, setLegalPage] = useState<"privacy" | "terms" | null>(null);


  useEffect(() => {
    const controller = new AbortController();
    let ignoreResult = false;

    getCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!ignoreResult) {
          setUser(currentUser);
          setUsernameDraft(currentUser.username);
        }
      })
      .catch((error: unknown) => {
        if (
          ignoreResult ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }

        if (error instanceof UserApiError && error.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        setHasError(true);
      })
      .finally(() => {
        if (!ignoreResult) setIsLoading(false);
      });

    return () => {
      ignoreResult = true;
      controller.abort();
    };
  }, [navigate, reloadKey]);

  if (isLoading) {
    return (
      <main className="flex min-h-[calc(100dvh-10rem)] items-center justify-center px-4">
        <div role="status" className="flex flex-col items-center gap-4">
          <span className="loading loading-spinner loading-lg text-primary" />
          <p className="text-base-content/65">{t("profilePage.loading")}</p>
        </div>
      </main>
    );
  }

  if (hasError || !user) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div role="alert" className="alert alert-error flex-col items-start">
          <h1 className="text-xl">{t("profilePage.error.title")}</h1>
          <p>{t("profilePage.error.description")}</p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setIsLoading(true);
              setHasError(false);
              setReloadKey((key) => key + 1);
            }}
          >
            {t("profilePage.error.retry")}
          </button>
        </div>
      </main>
    );
  }

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username;
  const displayedUsername = user.login42 ?? user.username;
  const notAvailable = t("profilePage.notAvailable");

  const intraInformation = [
    {
      label: t("profilePage.fields.fullName"),
      value: displayName,
      icon: UserRound,
    },
    {
      label: t("profilePage.fields.login42"),
      value: user.login42 ?? notAvailable,
      icon: AtSign,
    },
    {
      label: t("profilePage.fields.id42"),
      value: user.id42?.toString() ?? notAvailable,
      icon: Hash,
    },
    {
      label: t("profilePage.fields.email"),
      value: user.email,
      icon: Mail,
    },
  ];

  const peerlyInformation = [
    {
      label: t("profilePage.fields.authentication"),
      value: user.login42
        ? t("profilePage.values.intraAuthentication")
        : t("profilePage.values.peerlyAuthentication"),
      icon: ShieldCheck,
    },
    {
      label: t("profilePage.fields.accountStatus"),
      value: user.registrationCompleted
        ? t("profilePage.values.active")
        : t("profilePage.values.incomplete"),
      icon: BadgeCheck,
    },
  ];

  const handleUsernameUpdate = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const username = usernameDraft.trim();
    setEditError(null);
    setEditSuccess(false);

    if (username.length < 3 || username.length > 30) {
      setEditError(t("profilePage.edit.errors.length"));
      return;
    }

    if (!/^[A-Za-z0-9_-]+$/.test(username)) {
      setEditError(t("profilePage.edit.errors.format"));
      return;
    }

    if (username === user.username) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);

    try {
      const updatedUser = await updateCurrentUsername(username);
      setUser(updatedUser);
      setUsernameDraft(updatedUser.username);
      setIsEditing(false);
      setEditSuccess(true);
    } catch (error: unknown) {
      if (error instanceof UserApiError && error.status === 409) {
        setEditError(t("profilePage.edit.errors.conflict"));
      } else if (error instanceof UserApiError && error.status === 401) {
        navigate("/login", { replace: true });
      } else {
        setEditError(t("profilePage.edit.errors.generic"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarSelection = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";

    setAvatarError(null);
    setAvatarNotice(null);

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setAvatarError(t("profilePage.avatar.errors.format"));
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError(t("profilePage.avatar.errors.size"));
      return;
    }

    setIsUploadingAvatar(true);

    try {
      const updatedUser = await updateCurrentAvatar(file);
      setUser(updatedUser);
      setAvatarNotice(t("profilePage.avatar.uploadSuccess"));
    } catch (error: unknown) {
      if (error instanceof UserApiError && error.status === 413) {
        setAvatarError(t("profilePage.avatar.errors.size"));
      } else if (error instanceof UserApiError && error.status === 415) {
        setAvatarError(t("profilePage.avatar.errors.format"));
      } else if (error instanceof UserApiError && error.status === 401) {
        navigate("/login", { replace: true });
      } else {
        setAvatarError(t("profilePage.avatar.errors.generic"));
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleAvatarRemoval = async () => {
    setIsRemovingAvatar(true);
    setAvatarError(null);
    setAvatarNotice(null);

    try {
      const updatedUser = await resetCurrentAvatar();
      setUser(updatedUser);
      setAvatarNotice(t("profilePage.avatar.removeSuccess"));
    } catch (error: unknown) {
      if (error instanceof UserApiError && error.status === 401) {
        navigate("/login", { replace: true });
      } else {
        setAvatarError(t("profilePage.avatar.errors.generic"));
      }
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-9.5rem)] w-full flex flex-col">
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-3xl border border-primary/15 bg-base-200 shadow-xl">
        <div className="h-28 bg-linear-to-r from-primary/25 via-primary/10 to-transparent sm:h-36" />
        <div className="px-6 pb-8 sm:px-10">
          <div className="-mt-14 flex flex-col gap-5 sm:-mt-16 sm:flex-row sm:items-end">
            <div className="relative w-fit">
              <div className="avatar">
                <div className="size-28 overflow-hidden rounded-3xl border-4 border-base-200 bg-base-300 shadow-lg sm:size-32">
                  <UserAvatar
                    src={user.avatar}
                    alt={t("profilePage.avatarAlt")}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="absolute -bottom-2 -right-2 flex gap-1">
                {user.avatar.startsWith("/uploads/avatars/") && (
                  <button
                    type="button"
                    className="btn btn-circle btn-sm border-base-200 bg-base-300 text-error shadow-md"
                    disabled={isUploadingAvatar || isRemovingAvatar}
                    aria-label={t("profilePage.avatar.remove")}
                    title={t("profilePage.avatar.remove")}
                    onClick={handleAvatarRemoval}
                  >
                    {isRemovingAvatar ? (
                      <span className="loading loading-spinner loading-xs" />
                    ) : (
                      <RotateCcw aria-hidden="true" className="size-4" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-circle btn-sm btn-primary border-base-200 shadow-md"
                  disabled={isUploadingAvatar || isRemovingAvatar}
                  aria-label={t("profilePage.avatar.change")}
                  title={t("profilePage.avatar.change")}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {isUploadingAvatar ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <Pencil aria-hidden="true" className="size-4" />
                  )}
                </button>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarSelection}
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <h1 className="truncate text-3xl sm:text-4xl">{displayName}</h1>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="badge badge-primary">
                  @{displayedUsername}
                </span>
                {!user.login42 && !isEditing && (
                  <button
                    type="button"
                    className="btn btn-circle btn-ghost btn-xs text-primary"
                    aria-label={t("profilePage.edit.open")}
                    title={t("profilePage.edit.open")}
                    onClick={() => {
                      setEditError(null);
                      setEditSuccess(false);
                      setUsernameDraft(user.username);
                      setIsEditing(true);
                    }}
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                  </button>
                )}
              </div>

              {isEditing && (
                <form
                  className="mt-3 max-w-xl space-y-2"
                  onSubmit={handleUsernameUpdate}
                  noValidate
                >
                  <label className="sr-only" htmlFor="profile-username">
                    {t("profilePage.edit.usernameLabel")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="profile-username"
                      type="text"
                      className="input input-sm input-bordered min-w-52 flex-1 bg-base-300 focus:border-primary focus:outline-primary"
                      value={usernameDraft}
                      minLength={3}
                      maxLength={30}
                      pattern="[A-Za-z0-9_-]+"
                      autoComplete="username"
                      onChange={(event) => setUsernameDraft(event.target.value)}
                      aria-describedby="username-help username-error"
                    />
                    <button
                      type="submit"
                      className="btn btn-sm btn-primary"
                      disabled={isSaving}
                    >
                      {isSaving && (
                        <span className="loading loading-spinner loading-xs" />
                      )}
                      {t("profilePage.edit.save")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      disabled={isSaving}
                      onClick={() => {
                        setUsernameDraft(user.username);
                        setEditError(null);
                        setIsEditing(false);
                      }}
                    >
                      {t("profilePage.edit.cancel")}
                    </button>
                  </div>
                  <p
                    id="username-help"
                    className="text-xs text-base-content/55"
                  >
                    {t("profilePage.edit.usernameHint")}
                  </p>
                  {editError && (
                    <p
                      id="username-error"
                      role="alert"
                      className="text-xs text-error"
                    >
                      {editError}
                    </p>
                  )}
                </form>
              )}

              {editSuccess && (
                <p role="status" className="mt-2 text-sm text-success">
                  {t("profilePage.edit.success")}
                </p>
              )}

              <p className="mt-2 text-base-content/60">
                {t("profilePage.subtitle")}
              </p>
            </div>

            <div className="badge badge-outline badge-primary gap-2 px-4 py-3">
              <BadgeCheck aria-hidden="true" className="size-4" />
              {user.login42
                ? t("profilePage.values.intraAccount")
                : t("profilePage.values.peerlyAccount")}
            </div>
          </div>

          {(avatarError || avatarNotice) && (
            <div
              id="avatar-feedback"
              role={avatarError ? "alert" : "status"}
              className={`mt-5 text-sm ${avatarError ? "text-error" : "text-success"}`}
            >
              {avatarError ?? avatarNotice}
            </div>
          )}
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <ProfileSection
          title={t("profilePage.sections.intra")}
          description={t("profilePage.sections.intraDescription")}
          information={intraInformation}
        />
        <ProfileSection
          title={t("profilePage.sections.peerly")}
          description={t("profilePage.sections.peerlyDescription")}
          information={peerlyInformation}
        />
      </div>
    </main>

    <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
    
                <p className="text-sm text-gray-400">
                    © 2026 Peerly - {t("planner.allRightsReserved")}
                </p>
    
                <div className="flex gap-5 text-sm">
    
                    <button
                        type="button"
                        onClick={() => setLegalPage("privacy")}
                        className="hover:text-primary"
                    >
                        {t("planner.privacyPolicy")}
                    </button>
    
                    <button
                        type="button"
                        onClick={() => setLegalPage("terms")}
                        className="hover:text-primary"
                    >
                        {t("planner.termsOfUse")}
                    </button>
    
                </div>
            </div>
        </footer>
    
        {legalPage && (
            <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
    
                <div className="bg-base-100 text-base-content rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
    
                    <div className="flex justify-between items-center p-5 border-b">
    
                        <h2 className="text-xl font-bold">
                            {legalPage === "privacy"
                                ? t("planner.privacyPolicy")
                                : t("planner.termsOfUse")}
                        </h2>
    
                        <button
                            type="button"
                            onClick={() => setLegalPage(null)}
                            className="btn btn-ghost btn-sm"
                        >
                            ✕
                        </button>
    
                    </div>
    
                    <div className="p-6 overflow-y-auto">
    
                        {legalPage === "privacy" ? (
                            <PrivacyPolicy />
                        ) : (
                            <TermsOfUse />
                        )}
    
                    </div>
    
                </div>
            </div>
        )}
    </div>
  );
}

type ProfileInformation = {
  label: string;
  value: string;
  icon: typeof UserRound;
};

type ProfileSectionProps = {
  title: string;
  description: string;
  information: ProfileInformation[];
};

function ProfileSection({
  title,
  description,
  information,
}: ProfileSectionProps) {
  return (
    <div>
    <section className="card border border-base-content/10 bg-base-200">
      <div className="card-body gap-5 p-6 sm:p-8">
        <div>
          <h2 className="card-title text-2xl">{title}</h2>
          <p className="mt-1 text-sm text-base-content/55">{description}</p>
        </div>

        <dl className="divide-y divide-base-content/10">
          {information.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center gap-4 py-4 first:pt-0 last:pb-0"
            >
              <div className="rounded-xl bg-primary/10 p-3 text-primary">
                <Icon aria-hidden="true" className="size-5" />
              </div>
              <div className="min-w-0">
                <dt className="text-sm text-base-content/55">{label}</dt>
                <dd className="truncate font-semibold">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
    </div>
  );
}

export default Profile;
