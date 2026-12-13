import { Inbox, Search, Send, UserRoundCheck, Users } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import FriendCard from '../components/FriendCard'
import FriendRequestCard from '../components/FriendRequestCard'
import FriendUserCard from '../components/FriendUserCard'
import { useChat } from '../components/chat/chatContext'
import {
  acceptFriendRequest,
  cancelFriendRequest,
  FriendApiError,
  getFriends,
  getFriendRequests,
  removeFriend,
  rejectFriendRequest,
  searchUsers,
  sendFriendRequest,
  type AcceptedFriendship,
  type FriendRequestsResponse,
  type FriendSearchUser,
  type PendingFriendRequest,
  type UserSearchResponse,
} from '../services/friendApi'
import { createConversation } from '../services/chatApi'
import { ApiError } from '../services/http'
import PrivacyPolicy from "../components/PrivacyPolicy";
import TermsOfUse from "../components/TermsOfUse";

function Friends() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { friendsRevision } = useChat()
  const searchController = useRef<AbortController | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [searchResult, setSearchResult] = useState<UserSearchResponse | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [sendingUserId, setSendingUserId] = useState<number | null>(null)
  const [sentUserIds, setSentUserIds] = useState<Set<number>>(() => new Set())
  const [friendRequests, setFriendRequests] = useState<FriendRequestsResponse | null>(null)
  const [isLoadingRequests, setIsLoadingRequests] = useState(true)
  const [requestsError, setRequestsError] = useState(false)
  const [processingRequestId, setProcessingRequestId] = useState<number | null>(null)
  const [friends, setFriends] = useState<AcceptedFriendship[] | null>(null)
  const [isLoadingFriends, setIsLoadingFriends] = useState(true)
  const [friendsError, setFriendsError] = useState(false)
  const [removingFriendshipId, setRemovingFriendshipId] = useState<number | null>(null)
  const [openingChatUserId, setOpeningChatUserId] = useState<number | null>(null)
  const [legalPage, setLegalPage] = useState<"privacy" | "terms" | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  useEffect(() => () => searchController.current?.abort(), [])

  const loadFriendRequests = useCallback(async (signal?: AbortSignal, showLoading = true) => {
    if (signal?.aborted) return
    if (showLoading) {
      setIsLoadingRequests(true)
      setRequestsError(false)
    }

    try {
      const requests = await getFriendRequests(signal)
      if (signal?.aborted) return
      setFriendRequests(requests)
      setSentUserIds(new Set(requests.outgoing.map((request) => request.user.id)))
      setRequestsError(false)
    } catch (error: unknown) {
      if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) return

      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setRequestsError(true)
    } finally {
      if (!signal?.aborted) setIsLoadingRequests(false)
    }
  }, [navigate])

  const loadFriends = useCallback(async (
    signal?: AbortSignal,
    showLoading = true,
  ) => {
    if (signal?.aborted) return
    if (showLoading) {
      setIsLoadingFriends(true)
      setFriendsError(false)
    }

    try {
      const response = await getFriends(signal)
      if (signal?.aborted) return
      setFriends(response.friends)
      setFriendsError(false)
    } catch (error: unknown) {
      if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) return

      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setFriendsError(true)
    } finally {
      if (!signal?.aborted) setIsLoadingFriends(false)
    }
  }, [navigate])

  useEffect(() => {
    let controller = new AbortController()
    const refresh = () => {
      controller.abort()
      controller = new AbortController()
      void loadFriendRequests(controller.signal, false)
      void loadFriends(controller.signal, false)
    }
    const initialRefresh = window.setTimeout(refresh, 0)
    const refreshInterval = window.setInterval(refresh, 30_000)

    return () => {
      controller.abort()
      window.clearTimeout(initialRefresh)
      window.clearInterval(refreshInterval)
    }
  }, [friendsRevision, loadFriendRequests, loadFriends])

  const runSearch = async (query: string, page: number) => {
    searchController.current?.abort()
    const controller = new AbortController()
    searchController.current = controller
    setIsSearching(true)
    setSearchError(false)
    setFeedback(null)

    try {
      const result = await searchUsers(query, page, 12, controller.signal)
      setSearchResult(result)
      setActiveQuery(query)
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') return

      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setSearchError(true)
    } finally {
      if (searchController.current === controller) {
        setIsSearching(false)
      }
    }
  }

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = searchInput.trim()

    if (!query) return
    void runSearch(query, 1)
  }

  const handleAddFriend = async (user: FriendSearchUser) => {
    setSendingUserId(user.id)
    setFeedback(null)

    try {
      const result = await sendFriendRequest(user.id)
      if ('status' in result) {
        setFeedback({
          type: 'error',
          message: t('friendsPage.actions.alreadyExists'),
        })
        return
      }
      const { request } = result
      setSentUserIds((currentIds) => new Set(currentIds).add(user.id))
      setFriendRequests((currentRequests) => currentRequests &&
        !currentRequests.outgoing.some((item) => item.id === request.id) ? {
        ...currentRequests,
        outgoing: [
          {
            id: request.id,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
            user,
          },
          ...currentRequests.outgoing,
        ],
      } : currentRequests)
      setFeedback({
        type: 'success',
        message: t('friendsPage.actions.success', { name: user.username }),
      })
    } catch (error: unknown) {
      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setFeedback({
        type: 'error',
        message: error instanceof FriendApiError && error.status === 403
          ? t('friendsPage.actions.addBlocked')
          : t('friendsPage.actions.error'),
      })
    } finally {
      setSendingUserId(null)
    }
  }

  const handleRequestAction = async (
    request: PendingFriendRequest,
    action: 'accept' | 'reject' | 'cancel',
  ) => {
    setProcessingRequestId(request.id)
    setFeedback(null)

    try {
      if (action === 'accept') {
        await acceptFriendRequest(request.id)
        setFriends((currentFriends) => currentFriends &&
          !currentFriends.some((friendship) => friendship.id === request.id) ? [
          {
            id: request.id,
            since: new Date().toISOString(),
            user: request.user,
          },
          ...currentFriends,
        ] : currentFriends)
      } else if (action === 'reject') {
        await rejectFriendRequest(request.id)
      } else {
        await cancelFriendRequest(request.id)
      }

      setFriendRequests((currentRequests) => {
        if (!currentRequests) return currentRequests

        return action === 'cancel'
          ? {
              ...currentRequests,
              outgoing: currentRequests.outgoing.filter(
                (currentRequest) => currentRequest.id !== request.id,
              ),
            }
          : {
              ...currentRequests,
              incoming: currentRequests.incoming.filter(
                (currentRequest) => currentRequest.id !== request.id,
              ),
            }
      })

      if (action === 'cancel') {
        setSentUserIds((currentIds) => {
          const updatedIds = new Set(currentIds)
          updatedIds.delete(request.user.id)
          return updatedIds
        })
      }

      setFeedback({
        type: 'success',
        message: t(`friendsPage.requests.${action}Success`, {
          name: request.user.username,
        }),
      })
    } catch (error: unknown) {
      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setFeedback({
        type: 'error',
        message: t('friendsPage.requests.actionError'),
      })
    } finally {
      setProcessingRequestId(null)
    }
  }

  // Opens the direct message with this user, creating it the first time
  const handleMessage = async (userId: number) => {
    setOpeningChatUserId(userId)
    setFeedback(null)

    try {
      const conversation = await createConversation([userId])
      navigate(`/chat/${conversation.id}`)
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setFeedback({
        type: 'error',
        message: error instanceof ApiError && error.status === 403
          ? t('friendsPage.actions.messageBlocked')
          : t('friendsPage.actions.messageError'),
      })
    } finally {
      setOpeningChatUserId(null)
    }
  }

  const handleRemoveFriend = async (friendship: AcceptedFriendship) => {
    setRemovingFriendshipId(friendship.id)
    setFeedback(null)

    try {
      await removeFriend(friendship.id)
      setFriends((currentFriends) => currentFriends?.filter(
        (currentFriendship) => currentFriendship.id !== friendship.id,
      ) ?? currentFriends)
      setFeedback({
        type: 'success',
        message: t('friendsPage.list.removeSuccess', {
          name: friendship.user.username,
        }),
      })
    } catch (error: unknown) {
      if (error instanceof FriendApiError && error.status === 401) {
        navigate('/401', { replace: true })
        return
      }

      setFeedback({
        type: 'error',
        message: t('friendsPage.list.removeError'),
      })
    } finally {
      setRemovingFriendshipId(null)
    }
  }

  const totalPages = searchResult?.pagination.totalPages ?? 0
  const currentPage = searchResult?.pagination.page ?? 1
  const friendUserIds = new Set(friends?.map((friendship) => friendship.user.id))

  return (
    <main className="mx-auto min-h-[calc(100dvh-8rem)] max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 max-w-3xl">
        <p className="mb-1 text-sm font-semibold uppercase tracking-wider text-primary">
          {t('friendsPage.eyebrow')}
        </p>
        <h1 className="text-3xl sm:text-4xl">{t('friendsPage.title')}</h1>
        <p className="mt-2 text-base-content/60">{t('friendsPage.subtitle')}</p>
      </header>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`alert mb-6 ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
        >
          <span>{feedback.message}</span>
        </div>
      )}

      <section
        className="mb-8"
        aria-busy={isLoadingFriends}
        aria-labelledby="friend-list-title"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="friend-list-title" className="flex items-center gap-2 text-2xl">
              <UserRoundCheck aria-hidden="true" className="size-6 text-primary" />
              {t('friendsPage.list.title')}
            </h2>
            <p className="mt-1 text-sm text-base-content/60">
              {t('friendsPage.list.description')}
            </p>
          </div>
          {friends && (
            <span className="badge badge-primary badge-outline">
              {t('friendsPage.list.count', { count: friends.length })}
            </span>
          )}
        </div>

        {isLoadingFriends ? (
          <div className="flex min-h-32 items-center justify-center rounded-2xl border border-base-content/10 bg-base-200">
            <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
            <span className="sr-only">{t('friendsPage.list.loading')}</span>
          </div>
        ) : friendsError ? (
          <div role="alert" className="alert alert-error">
            <span>{t('friendsPage.list.error')}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void loadFriends()}
            >
              {t('friendsPage.list.retry')}
            </button>
          </div>
        ) : friends?.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-base-content/15 bg-base-200/50 px-6 py-12 text-center">
            <Users aria-hidden="true" className="mx-auto size-10 text-primary/70" />
            <p className="mt-4 text-base-content/60">{t('friendsPage.list.empty')}</p>
          </div>
        ) : friends && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {friends.map((friendship) => (
              <FriendCard
                key={friendship.id}
                friendship={friendship}
                isRemoving={removingFriendshipId === friendship.id}
                onRemove={(selectedFriendship) => {
                  void handleRemoveFriend(selectedFriendship)
                }}
                isOpeningChat={openingChatUserId === friendship.user.id}
                onMessage={(userId) => void handleMessage(userId)}
              />
            ))}
          </div>
        )}
      </section>

      <section
        className="mb-8"
        aria-busy={isLoadingRequests}
        aria-labelledby="friend-requests-title"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="friend-requests-title" className="text-2xl">
              {t('friendsPage.requests.title')}
            </h2>
            <p className="mt-1 text-sm text-base-content/60">
              {t('friendsPage.requests.description')}
            </p>
          </div>
        </div>

        {isLoadingRequests ? (
          <div className="flex min-h-32 items-center justify-center rounded-2xl border border-base-content/10 bg-base-200">
            <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
            <span className="sr-only">{t('friendsPage.requests.loading')}</span>
          </div>
        ) : requestsError ? (
          <div role="alert" className="alert alert-error">
            <span>{t('friendsPage.requests.error')}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void loadFriendRequests()}
            >
              {t('friendsPage.requests.retry')}
            </button>
          </div>
        ) : friendRequests && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-primary/15 bg-base-200 p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-xl">
                <Inbox aria-hidden="true" className="size-5 text-primary" />
                {t('friendsPage.requests.incoming')}
                <span className="badge badge-primary badge-sm">
                  {friendRequests.incoming.length}
                </span>
              </h3>

              {friendRequests.incoming.length === 0 ? (
                <p className="mt-5 text-sm text-base-content/55">
                  {t('friendsPage.requests.incomingEmpty')}
                </p>
              ) : (
                <div className="mt-4 grid gap-3">
                  {friendRequests.incoming.map((request) => (
                    <FriendRequestCard
                      key={request.id}
                      request={request}
                      direction="incoming"
                      isProcessing={processingRequestId === request.id}
                      onAccept={(selectedRequest) => {
                        void handleRequestAction(selectedRequest, 'accept')
                      }}
                      onReject={(selectedRequest) => {
                        void handleRequestAction(selectedRequest, 'reject')
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-primary/15 bg-base-200 p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-xl">
                <Send aria-hidden="true" className="size-5 text-primary" />
                {t('friendsPage.requests.outgoing')}
                <span className="badge badge-outline badge-sm">
                  {friendRequests.outgoing.length}
                </span>
              </h3>

              {friendRequests.outgoing.length === 0 ? (
                <p className="mt-5 text-sm text-base-content/55">
                  {t('friendsPage.requests.outgoingEmpty')}
                </p>
              ) : (
                <div className="mt-4 grid gap-3">
                  {friendRequests.outgoing.map((request) => (
                    <FriendRequestCard
                      key={request.id}
                      request={request}
                      direction="outgoing"
                      isProcessing={processingRequestId === request.id}
                      onCancel={(selectedRequest) => {
                        void handleRequestAction(selectedRequest, 'cancel')
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="card border border-primary/15 bg-base-200 shadow-xl">
        <div className="card-body gap-5 p-5 sm:p-7">
          <div>
            <h2 className="card-title text-2xl">{t('friendsPage.search.title')}</h2>
            <p className="mt-1 text-sm text-base-content/60">
              {t('friendsPage.search.description')}
            </p>
          </div>

          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
            <label
              htmlFor="friend-search"
              className="input input-lg w-full min-w-0 border-base-content/15 sm:flex-1 bg-base-300 focus-within:border-primary"
            >
              <Search aria-hidden="true" className="size-5 text-base-content/45" />
              <span className="sr-only">{t('friendsPage.search.label')}</span>
              <input
                className="min-w-0"
                id="friend-search"
                name="friendSearch"
                type="search"
                value={searchInput}
                maxLength={50}
                autoComplete="off"
                placeholder={t('friendsPage.search.placeholder')}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </label>
            <button
              type="submit"
              className="btn btn-primary btn-lg sm:min-w-36"
              disabled={isSearching || !searchInput.trim()}
            >
              {isSearching && (
                <span className="loading loading-spinner loading-sm" aria-hidden="true" />
              )}
              {isSearching
                ? t('friendsPage.search.searching')
                : t('friendsPage.search.action')}
            </button>
          </form>
        </div>
      </section>

      <section className="mt-8" aria-busy={isSearching} aria-live="polite">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">{t('friendsPage.results.title')}</h2>
          {searchResult && (
            <span className="badge badge-outline">
              {t('friendsPage.results.count', { count: searchResult.pagination.total })}
            </span>
          )}
        </div>

        {searchError ? (
          <div role="alert" className="alert alert-error">
            <span>{t('friendsPage.results.error')}</span>
          </div>
        ) : !searchResult ? (
          <div className="rounded-2xl border border-dashed border-base-content/15 bg-base-200/50 px-6 py-14 text-center">
            <Users aria-hidden="true" className="mx-auto size-10 text-primary/70" />
            <p className="mt-4 text-base-content/60">{t('friendsPage.results.initial')}</p>
          </div>
        ) : searchResult.users.length === 0 ? (
          <div className="rounded-2xl border border-base-content/10 bg-base-200 px-6 py-12 text-center">
            <p className="text-base-content/60">{t('friendsPage.results.empty')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {searchResult.users.map((user) => (
              <FriendUserCard
                key={user.id}
                user={user}
                isSending={sendingUserId === user.id}
                isFriend={friendUserIds.has(user.id)}
                requestSent={sentUserIds.has(user.id)}
                onAdd={handleAddFriend}
                isOpeningChat={openingChatUserId === user.id}
                onMessage={(userId) => void handleMessage(userId)}
              />
            ))}
          </div>
        )}

        {searchResult && totalPages > 1 && (
          <nav
            className="mt-6 flex items-center justify-center gap-3"
            aria-label={t('friendsPage.pagination.label')}
          >
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isSearching || currentPage <= 1}
              onClick={() => void runSearch(activeQuery, currentPage - 1)}
            >
              {t('friendsPage.pagination.previous')}
            </button>
            <span className="text-sm text-base-content/60">
              {t('friendsPage.pagination.page', { page: currentPage, total: totalPages })}
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={isSearching || currentPage >= totalPages}
              onClick={() => void runSearch(activeQuery, currentPage + 1)}
            >
              {t('friendsPage.pagination.next')}
            </button>
          </nav>
        )}
      </section>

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
    </main>
  )
}

export default Friends
