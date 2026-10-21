import { useId, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { peerlyCloseEyes, peerlyOpenEyes } from '../assets'

type LabelInputProps = {
	label: string;
	placeholder: string;
	value: string;
	type?: 'text' | 'email' | 'password';
	name?: string;
	autoComplete?: string;
	password?: boolean;
	error?: string;
	disabled?: boolean;
	onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

function LabelInput ({ label, placeholder, value, type = 'text', name, autoComplete, password, error, disabled = false, onChange }: LabelInputProps) {
	const { t } = useTranslation()
	const inputId = useId()
	const [isPasswordVisible, setIsPasswordVisible] = useState(false)

	return (
		<div className="flex flex-col">
			<label htmlFor={inputId}>{label}</label>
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
					className={`input input-bordered w-full bg-base-300 ${password ? 'pr-12' : ''} ${error ? 'input-error' : ''}`}
				/>
				{password && (
					<button
						type="button"
						aria-label={t(
							isPasswordVisible
								? 'auth.passwordVisibility.hide'
								: 'auth.passwordVisibility.show',
						)}
						aria-pressed={isPasswordVisible}
						onClick={() => setIsPasswordVisible((isVisible) => !isVisible)}
						className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 focus-visible:outline-2 focus-visible:outline-primary"
					>
						<img
							src={isPasswordVisible ? peerlyOpenEyes : peerlyCloseEyes}
							alt=""
							aria-hidden="true"
							className="h-6 w-6"
						/>
					</button>
				)}
			</div>
			{error && <p id={`${inputId}-error`} className="mt-1 text-sm text-error">{error}</p>}
		</div>
	)
}

export default LabelInput
