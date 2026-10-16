import { peerlyIcon } from "../assets"

type inputLabelProps = {
	label: string;
	placeholder: string;
	value: string;
	password?: boolean;
}

function LabelInput ({label, placeholder, value, password}: inputLabelProps) {

	function icon(password: boolean | undefined) {
		if (password)
			return (
				<div className="absolute top-1/2 right-2 transform -translate-y-1/2">
				<img src={peerlyIcon} className="w-6 h-6"></img>
				</div>
			)
		}
	return <div className="flex flex-col">
			<label>{label}</label>
			<div className="relative w">
				{icon(password)}
				<input id="mail"
				placeholder={placeholder}
				defaultValue={value}
				className="bg-[#123C2B] rounded-md p-2 w-full"
				></input>
			</div>
			</div>
}

export default LabelInput
