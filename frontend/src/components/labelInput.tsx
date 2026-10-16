import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { peerlyCloseEyes, peerlyOpenEyes } from '../assets'

type inputLabelProps = {
	label: string;
	placeholder: string;
	value: string;
	password?: boolean;
}

function LabelInput ({ label, placeholder, value, password }: inputLabelProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)

	return (
		<div className="flex flex-col">
			<label htmlFor={inputId}>{label}</label>
			<div className="relative">
				<input
					id={inputId}
					type={password && !isPasswordVisible ? 'password' : 'text'}
					placeholder={placeholder}
					defaultValue={value}
					className={`w-full rounded-md bg-base-300 p-2 ${password ? 'pr-12' : ''}`}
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
		</div>
	)
}

export default LabelInput
