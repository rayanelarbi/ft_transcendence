import { peerlyLogo } from '../assets'

type PeerLogoProps = {
	className?: string;
}

// autoscale
function PeerLogo({ className = 'h-7 w-7 lg:h-9 lg:w-9 2xl:h-10 2xl:w-10' }: PeerLogoProps) {
	return (
		<img
			src={peerlyLogo}
			alt=""
			aria-hidden="true"
			className={`${className} object-contain`}
		/>
	);
}

export default PeerLogo;
