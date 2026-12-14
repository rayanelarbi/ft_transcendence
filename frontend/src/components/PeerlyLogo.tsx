import { peerlyLogo } from '../assets'

type PeerlyLogoProps = {
  className?: string
}

// autoscale
function PeerlyLogo({ className = 'h-7 w-7 lg:h-9 lg:w-9 2xl:h-10 2xl:w-10' }: PeerlyLogoProps) {
  return (
    <img src={peerlyLogo} alt="" aria-hidden="true" className={`${className} object-contain`} />
  )
}

export default PeerlyLogo
