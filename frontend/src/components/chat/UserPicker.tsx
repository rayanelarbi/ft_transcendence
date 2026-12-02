import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatUser } from '../../services/chatApi'
import { searchUsers } from '../../services/friendApi'
import { isAbortError } from '../../services/http'
import UserAvatar from '../UserAvatar'

type UserPickerProps = {
  selected: ChatUser[]
  onChange: (selected: ChatUser[]) => void
  // Users who cannot be picked (already members)
  excludedIds?: number[]
  max?: number
}

const SEARCH_DELAY_MS = 300

function UserPicker({ selected, onChange, excludedIds = [], max }: UserPickerProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ChatUser[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const trimmed = query.trim()

  useEffect(() => {
    if (!trimmed) return

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setIsSearching(true)
      searchUsers(trimmed, 1, 8, controller.signal)
        .then((response) => setResults(response.users))
        .catch((error: unknown) => {
          if (!isAbortError(error)) setResults([])
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsSearching(false)
        })
    }, SEARCH_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmed])

  const hidden = new Set([...excludedIds, ...selected.map((user) => user.id)])
  const visibleResults = trimmed ? results.filter((user) => !hidden.has(user.id)) : []
  const isFull = max !== undefined && selected.length >= max

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-base-content/60">{t('chatPage.newDialog.selected')}</p>
          <ul className="flex flex-wrap gap-2">
            {selected.map((user) => (
              <li key={user.id} className="badge badge-primary badge-lg gap-1 pr-1">
                {user.username}
                <button
                  type="button"
                  className="btn btn-ghost btn-circle btn-xs"
                  aria-label={t('chatPage.newDialog.remove', { name: user.username })}
                  onClick={() => onChange(selected.filter((item) => item.id !== user.id))}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <label className="input w-full">
        <Search aria-hidden="true" className="size-4 opacity-60" />
        <span className="sr-only">{t('chatPage.newDialog.search')}</span>
        <input
          type="search"
          value={query}
          maxLength={50}
          disabled={isFull}
          placeholder={t('chatPage.newDialog.searchPlaceholder')}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      {trimmed && (
        <div className="max-h-56 overflow-y-auto" aria-live="polite">
          {isSearching ? (
            <p className="py-3 text-center text-sm text-base-content/60">{t('chatPage.newDialog.searching')}</p>
          ) : visibleResults.length === 0 ? (
            <p className="py-3 text-center text-sm text-base-content/60">{t('chatPage.newDialog.noResults')}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {visibleResults.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-base-300/70"
                    disabled={isFull}
                    onClick={() => {
                      onChange([...selected, user])
                      setQuery('')
                    }}
                  >
                    <UserAvatar
                      src={user.avatar}
                      alt=""
                      className="size-9 rounded-xl bg-base-300 object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{user.username}</span>
                      {user.login42 && (
                        <span className="block truncate text-xs text-base-content/55">@{user.login42}</span>
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`size-2.5 rounded-full ${user.isOnline ? 'bg-primary' : 'bg-base-content/25'}`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default UserPicker
