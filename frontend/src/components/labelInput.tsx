import { useId, useState, type ChangeEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type inputLabelProps = {
  label: string
  placeholder: string
  value: string
  type?: 'text' | 'email'
  name?: string
  autoComplete?: string
  password?: boolean
  error?: string
  disabled?: boolean
  labelAction?: ReactNode
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
}

// eye icon svg
function EyeIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <path d="M1 1l22 22" />
    </svg>
  )
}

function LabelInput({
  label,
  placeholder,
  value,
  type = 'text',
  name,
  autoComplete,
  password,
  error,
  disabled = false,
  labelAction,
  onChange,
}: inputLabelProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {labelAction ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <label htmlFor={inputId} className="peer-label">
            {label}
          </label>
          {labelAction}
        </div>
      ) : (
        <label htmlFor={inputId} className="peer-label">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          type={password && !isPasswordVisible ? 'password' : type}
          name={name}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`peer-input ${password ? 'peer-input-has-eye' : ''} ${error ? 'peer-input-error' : ''}`}
        />
        {password && (
          <button
            type="button"
            aria-label={t(
              isPasswordVisible ? 'auth.passwordVisibility.hide' : 'auth.passwordVisibility.show',
            )}
            aria-pressed={isPasswordVisible}
            onClick={() => setIsPasswordVisible((isVisible) => !isVisible)}
            className="peer-eye"
          >
            <EyeIcon visible={isPasswordVisible} />
          </button>
        )}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-[13px] leading-tight wrap-anywhere text-error">
          {error}
        </p>
      )}
    </div>
  )
}

export default LabelInput
