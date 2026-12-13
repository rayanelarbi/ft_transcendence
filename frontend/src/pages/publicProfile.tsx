import {
  ArrowLeft,
  AtSign,
  Eye,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import UserAvatar from '../components/UserAvatar'
import { createConversation } from '../services/chatApi'
import { ApiError } from '../services/http'
import {
  getPublicUserProfile,
  type PublicUserProfileResponse,
  UserApiError,
} from '../services/userApi'

function PublicProfile() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { userId: userIdParameter } = useParams()
  // ?preview: my own profile as other members see it (opened from the settings page)
  const [searchParameters] = useSearchParams()
  const isPreview = searchParameters.has('preview')
  const userId = Number(userIdParameter)
  const hasValidUserId = Number.isInteger(userId) && userId > 0
  const [profile, setProfile] = useState<PublicUserProfileResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorStatus, setErrorStatus] = useState<number | null>(null)
  const [isOpeningChat, setIsOpeningChat] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  useEffect(() => {
    if (!hasValidUserId) return

    const controller = new AbortController()
    let ignoreResult = false

    getPublicUserProfile(userId, controller.signal)
      .then((response) => {
        if (ignoreResult) return

        if (response.relationship.status === 'SELF' && !isPreview) {
          navigate('/profile', { replace: true })
          return
        }

        setProfile(response)
      })
      .catch((error: unknown) => {
        if (
          ignoreResult ||
          (error instanceof Error && error.name === 'AbortError')
        ) return

        setErrorStatus(error instanceof UserApiError ? error.status : 500)
      })
      .finally(() => {
        if (!ignoreResult) setIsLoading(false)
      })

    return () => {
      ignoreResult = true
      controller.abort()
    }
  }, [hasValidUserId, isPreview, navigate, userId])

  const openChat = async () => {
    setIsOpeningChat(true)
    setChatError(null)
    try {
      const conversation = await createConversation([userId])
      navigate(`/chat/${conversation.id}`)
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setChatError(error instanceof ApiError && error.status === 403
        ? t('publicProfilePage.messageBlocked')
        : t('publicProfilePage.messageError'))
    } finally {
      setIsOpeningChat(false)
    }
  }

  if (hasValidUserId && isLoading) {
    return (
      <main className="flex min-h-[calc(100dvh-10rem)] items-center justify-center px-4">
        <div role="status" className="flex flex-col items-center gap-4">
          <span className="loading loading-spinner loading-lg text-primary" />
          <p className="text-base-content/65">{t('publicProfilePage.loading')}</p>
        </div>
      </main>
    )
  }

  if (!hasValidUserId || !profile || errorStatus) {
    const isNotFound = !hasValidUserId || errorStatus === 404

    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div role="alert" className="alert alert-error flex-col items-start">
          <h1 className="text-xl">
            {isNotFound
              ? t('publicProfilePage.error.notFoundTitle')
              : t('publicProfilePage.error.title')}
          </h1>
          <p>
            {isNotFound
              ? t('publicProfilePage.error.notFoundDescription')
              : t('publicProfilePage.error.description')}
          </p>
          <Link to="/friends" className="btn btn-sm">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('publicProfilePage.back')}
          </Link>
        </div>
      </main>
    )
  }

  const { user, relationship } = profile
  const isSelf = relationship.status === 'SELF'
  const backLink = isSelf ? '/settings' : '/friends'
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ')
    || user.username
  const displayedLogin = user.login42 ?? user.username
  const isIntraAccount = Boolean(user.login42)

  return (
    <main className="mx-auto min-h-[calc(100dvh-8rem)] max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to={backLink} className="btn btn-ghost btn-sm mb-6">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {isSelf ? t('publicProfilePage.backToSettings') : t('publicProfilePage.back')}
      </Link>

      {isSelf && (
        <div role="status" className="alert mb-6">
          <Eye aria-hidden="true" className="size-5" />
          <span>{t('publicProfilePage.previewNotice')}</span>
        </div>
      )}

      <section className="overflow-hidden rounded-3xl border border-primary/20 bg-base-200 shadow-xl">
        <div className="h-28 bg-gradient-to-r from-primary/30 via-primary/15 to-transparent sm:h-36" />
        <div className="px-6 pb-8 sm:px-10">
          <div className="-mt-14 flex flex-col gap-6 sm:-mt-16 sm:flex-row sm:items-end">
            <div className="size-28 shrink-0 overflow-hidden rounded-3xl border-4 border-base-200 bg-base-300 ring-2 ring-primary/40 sm:size-32">
              <UserAvatar
                src={user.avatar}
                alt={t('publicProfilePage.avatarAlt', { name: user.username })}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 sm:pb-2">
              <h1 className="text-3xl wrap-anywhere sm:text-4xl">{displayName}</h1>
              <p className="mt-2 flex items-center gap-1.5 text-base-content/60">
                <AtSign aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 wrap-anywhere">{displayedLogin}</span>
              </p>
              <p className="mt-3 max-w-xl text-sm leading-6 text-base-content/55">
                {t('publicProfilePage.description')}
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:items-end sm:pb-2">
              <div className="flex items-center gap-2 rounded-full border border-base-content/10 bg-base-300 px-4 py-2 text-sm">
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${user.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
                />
                {user.isOnline
                  ? t('publicProfilePage.online')
                  : t('publicProfilePage.offline')}
              </div>
              {!isSelf && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isOpeningChat}
                  onClick={() => void openChat()}
                >
                  {isOpeningChat
                    ? <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                    : <MessageCircle aria-hidden="true" className="size-4" />}
                  {t('publicProfilePage.message')}
                </button>
              )}
              {chatError && (
                <p role="alert" className="max-w-52 text-sm text-error">
                  {chatError}
                </p>
              )}
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-base-content/10 bg-base-300 p-5">
              <p className="text-sm text-base-content/55">
                {t('publicProfilePage.fields.username')}
              </p>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
                <UserRound aria-hidden="true" className="size-5 text-primary" />
                {user.username}
              </p>
            </div>

            {user.login42 && (
              <div className="rounded-2xl border border-base-content/10 bg-base-300 p-5">
                <p className="text-sm text-base-content/55">
                  {t('publicProfilePage.fields.login42')}
                </p>
                <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
                  <AtSign aria-hidden="true" className="size-5 text-primary" />
                  <span className="min-w-0 wrap-anywhere">{user.login42}</span>
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-base-content/10 bg-base-300 p-5">
              <p className="text-sm text-base-content/55">
                {t('publicProfilePage.fields.accountType')}
              </p>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
                {isIntraAccount ? (
                  <GraduationCap aria-hidden="true" className="size-5 text-primary" />
                ) : (
                  <ShieldCheck aria-hidden="true" className="size-5 text-primary" />
                )}
                {isIntraAccount
                  ? t('publicProfilePage.accountType.intra')
                  : t('publicProfilePage.accountType.peerly')}
              </p>
            </div>

            <div className="rounded-2xl border border-base-content/10 bg-base-300 p-5">
              <p className="text-sm text-base-content/55">
                {t('publicProfilePage.fields.relationship')}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {t(`publicProfilePage.relationship.${relationship.status}`)}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

export default PublicProfile
