import { SendHorizontal } from 'lucide-react'
import { type FormEvent, type KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MESSAGE_MAX_LENGTH } from '../../services/chatApi'

type MessageInputProps = {
  // Resolves to true when the message was saved
  onSend: (content: string) => Promise<boolean>
  // Called while the user writes (the socket throttles what it sends)
  onTyping?: () => void
  error: string | null
}

// The counter appears this close to the limit
const COUNTER_FROM = MESSAGE_MAX_LENGTH - 200

function MessageInput({ onSend, onTyping, error }: MessageInputProps) {
  const { t } = useTranslation()
  const [content, setContent] = useState('')
  const [isSending, setIsSending] = useState(false)
  const trimmed = content.trim()
  const overLimit = content.length - MESSAGE_MAX_LENGTH
  const canSend = trimmed.length > 0 && overLimit <= 0 && !isSending

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!canSend) return

    setIsSending(true)
    const sent = await onSend(trimmed)
    setIsSending(false)
    if (sent) setContent('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends; Shift+Enter, or Enter while composing an accent, goes to the next line
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="border-t border-base-content/10 p-3 sm:p-4"
    >
      {error && (
        <p role="alert" className="mb-2 text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex items-end gap-2">
        <label className="sr-only" htmlFor="chat-message-input">
          {t('chatPage.input.label')}
        </label>
        <textarea
          id="chat-message-input"
          className="textarea field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-2xl"
          rows={1}
          value={content}
          placeholder={t('chatPage.input.placeholder')}
          aria-describedby="chat-message-hint"
          aria-invalid={overLimit > 0}
          onChange={(event) => {
            setContent(event.target.value)
            if (event.target.value.trim()) onTyping?.()
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className="btn btn-primary btn-circle shrink-0"
          disabled={!canSend}
          aria-label={t('chatPage.input.send')}
        >
          {isSending ? (
            <span className="loading loading-spinner loading-sm" aria-hidden="true" />
          ) : (
            <SendHorizontal aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-2 px-1 text-xs text-base-content/45">
        <span id="chat-message-hint" className="hidden sm:inline">
          {t('chatPage.input.hint')}
        </span>
        {overLimit > 0 ? (
          <span className="text-error">{t('chatPage.input.tooLong', { count: overLimit })}</span>
        ) : (
          content.length >= COUNTER_FROM && (
            <span>
              {content.length} / {MESSAGE_MAX_LENGTH}
            </span>
          )
        )}
      </div>
    </form>
  )
}

export default MessageInput
