import {
  AtSign,
  BadgeCheck,
  CircleUserRound,
  Hash,
  Mail,
  Pencil,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import UserAvatar from "../components/UserAvatar";
import {
  getCurrentUser,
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
  const displayedLogin = user.login42 ?? user.username;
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
      label: t("profilePage.fields.username"),
      value: user.username,
      icon: CircleUserRound,
    },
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

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-3xl border border-primary/15 bg-base-200 shadow-xl">
        <div className="h-28 bg-gradient-to-r from-primary/25 via-primary/10 to-transparent sm:h-36" />
        <div className="px-6 pb-8 sm:px-10">
          <div className="-mt-14 flex flex-col gap-5 sm:-mt-16 sm:flex-row sm:items-end">
            <div className="avatar">
              <div className="size-28 overflow-hidden rounded-3xl border-4 border-base-200 bg-base-300 shadow-lg sm:size-32">
                <UserAvatar
                  src={user.avatar}
                  alt={t("profilePage.avatarAlt")}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="truncate text-3xl sm:text-4xl">{displayName}</h1>
                <span className="badge badge-primary">@{displayedLogin}</span>
              </div>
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

      <section className="card mt-6 border border-base-content/10 bg-base-200">
        <div className="card-body gap-5 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="card-title text-2xl">
                {t("profilePage.edit.title")}
              </h2>
              <p className="mt-1 text-sm text-base-content/55">
                {t("profilePage.edit.description")}
              </p>
            </div>

            {!isEditing && (
              <button
                type="button"
                className="btn btn-outline btn-primary"
                onClick={() => {
                  setEditError(null);
                  setEditSuccess(false);
                  setUsernameDraft(user.username);
                  setIsEditing(true);
                }}
              >
                <Pencil aria-hidden="true" className="size-4" />
                {t("profilePage.edit.open")}
              </button>
            )}
          </div>

          {editSuccess && (
            <div role="status" className="alert alert-success">
              <span>{t("profilePage.edit.success")}</span>
            </div>
          )}

          {isEditing && (
            <form
              className="max-w-xl space-y-4"
              onSubmit={handleUsernameUpdate}
              noValidate
            >
              <label className="form-control w-full">
                <span className="label-text mb-2 font-semibold">
                  {t("profilePage.edit.usernameLabel")}
                </span>
                <input
                  type="text"
                  className="input input-bordered w-full bg-base-300 focus:border-primary focus:outline-primary"
                  value={usernameDraft}
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9_-]+"
                  autoComplete="username"
                  onChange={(event) => setUsernameDraft(event.target.value)}
                  aria-describedby="username-help username-error"
                />
                <span
                  id="username-help"
                  className="mt-2 text-sm text-base-content/55"
                >
                  {t("profilePage.edit.usernameHint")}
                </span>
              </label>

              {editError && (
                <p id="username-error" role="alert" className="text-sm text-error">
                  {editError}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSaving}
                >
                  {isSaving && (
                    <span className="loading loading-spinner loading-sm" />
                  )}
                  {isSaving
                    ? t("profilePage.edit.saving")
                    : t("profilePage.edit.save")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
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
            </form>
          )}
        </div>
      </section>
    </main>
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
  );
}

export default Profile;
