import { AtSign, MessageCircle, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import UserAvatar from '../components/UserAvatar'
import { createConversation } from '../services/chatApi'
import { ApiError, isAbortError } from '../services/http'
import { getPublicProfile, type PublicProfileResponse } from '../services/profileApi'

// Another user's profile, opened from the chat (and later from the friends page).
//
// PLACEHOLDER: this page only shows the basic data that GET /users/:userId already
// returns (identity, online status, relationship) and a Message button. The rest
// of the profile (layout, bio, stats, friend actions...) is still to be designed.
function UserProfilePage() {
  const { userId } = useParams()
  // A new user in the URL starts from a fresh state
  return <UserProfile key={userId} userId={Number(userId)} />
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'notFound' }
  | { status: 'ready'; profile: PublicProfileResponse }

function UserProfile({ userId }: { userId: number }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isValidId = Number.isInteger(userId) && userId > 0
  const [state, setState] = useState<LoadState>(isValidId ? { status: 'loading' } : { status: 'notFound' })
  const [reloadKey, setReloadKey] = useState(0)
  const [isOpeningChat, setIsOpeningChat] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  useEffect(() => {
    if (!isValidId) return

    const controller = new AbortController()
    getPublicProfile(userId, controller.signal)
      .then((profile) => {
        // My own profile has its own page, where it can be edited
        if (profile.relationship.status === 'SELF') {
          navigate('/profile', { replace: true })
          return
        }
        setState({ status: 'ready', profile })
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        if (error instanceof ApiError && error.status === 401) {
          navigate('/401', { replace: true })
          return
        }
        setState(error instanceof ApiError && (error.status === 404 || error.status === 400)
          ? { status: 'notFound' }
          : { status: 'error' })
      })

    return () => controller.abort()
  }, [userId, isValidId, navigate, reloadKey])

  const openChat = async () => {
    setIsOpeningChat(true)
    setChatError(null)
    try {
      const conversation = await createConversation([userId])
      navigate(`/chat/${conversation.id}`)
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }
      setChatError(error instanceof ApiError && error.status === 403
        ? t('userProfilePage.messageBlocked')
        : t('userProfilePage.messageError'))
    } finally {
      setIsOpeningChat(false)
    }
  }

  if (state.status === 'loading') {
    return (
      <main className="flex min-h-[calc(100dvh-10rem)] items-center justify-center px-4">
        <div role="status" className="flex flex-col items-center gap-4">
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
          <p className="text-base-content/65">{t('userProfilePage.loading')}</p>
        </div>
      </main>
    )
  }

  if (state.status !== 'ready') {
    const notFound = state.status === 'notFound'
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div role="alert" className="alert alert-error flex-col items-start">
          <h1 className="text-xl">{t(notFound ? 'userProfilePage.notFound' : 'userProfilePage.error')}</h1>
          {notFound ? (
            <Link to="/chat" className="btn btn-sm">{t('userProfilePage.backToChat')}</Link>
          ) : (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setState({ status: 'loading' })
                setReloadKey((key) => key + 1)
              }}
            >
              {t('userProfilePage.retry')}
            </button>
          )}
        </div>
      </main>
    )
  }

  const { user, relationship } = state.profile
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ')

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <section className="flex flex-col items-center gap-5 rounded-3xl border border-base-content/10 bg-base-200 p-6 text-center sm:flex-row sm:text-left">
        <UserAvatar src={user.avatar} alt="" className="size-24 rounded-3xl bg-base-300 object-cover" />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-3xl">{user.username}</h1>
          {user.login42 && (
            <p className="mt-1 flex items-center justify-center gap-1 text-base-content/65 sm:justify-start">
              <AtSign aria-hidden="true" className="size-4" />
              {user.login42}
            </p>
          )}
          {fullName && (
            <p className="mt-1 flex items-center justify-center gap-1 text-base-content/65 sm:justify-start">
              <UserRound aria-hidden="true" className="size-4" />
              {fullName}
            </p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className="badge gap-1.5">
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${user.isOnline ? 'bg-primary' : 'bg-base-content/30'}`}
              />
              {user.isOnline ? t('userProfilePage.online') : t('userProfilePage.offline')}
            </span>
            {relationship.status !== 'NONE' && (
              <span className="badge badge-primary badge-outline">
                {t(`userProfilePage.relationship.${relationship.status}`)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 sm:items-end">
          <button
            type="button"
            className="btn btn-primary"
            disabled={isOpeningChat}
            onClick={() => void openChat()}
          >
            {isOpeningChat
              ? <span className="loading loading-spinner loading-sm" aria-hidden="true" />
              : <MessageCircle aria-hidden="true" className="size-4" />}
            {t('userProfilePage.message')}
          </button>
          {chatError && <p role="alert" className="text-sm text-error">{chatError}</p>}
        </div>
      </section>

      <section className="rounded-3xl border border-dashed border-base-content/20 p-6 text-center text-base-content/60">
        {t('userProfilePage.placeholder')}
      </section>
    </main>
  )
}

export default UserProfilePage
