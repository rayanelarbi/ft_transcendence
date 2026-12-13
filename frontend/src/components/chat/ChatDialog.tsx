import { type ReactNode, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

type ChatDialogProps = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

// A modal on the native <dialog>: focus trap and Escape come with it
function ChatDialog({ open, title, onClose, children }: ChatDialogProps) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-bottom [&:not([open])]:hidden sm:modal-middle"
      aria-label={title}
      onClose={onClose}
    >
      <div className="modal-box max-h-[85dvh] min-w-0 bg-base-200 p-4 wrap-anywhere sm:p-6">
        <h2 className="mb-4 text-2xl">{title}</h2>
        {open && children}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit" aria-label={t('chatPage.details.close')}>
          {t('chatPage.details.close')}
        </button>
      </form>
    </dialog>
  )
}

export default ChatDialog
