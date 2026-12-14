import iziToast, { type IziToastSettings } from 'izitoast'
import 'izitoast/dist/css/iziToast.min.css'
import '../styles/toast.css'

type PeerlyToastOptions = {
  title: string
  message: string
}

const peerlyToastSettings: IziToastSettings = {
  class: 'peerly-toast',
  theme: 'dark',
  position: 'topRight',
  timeout: 5_000,
  close: true,
  closeOnEscape: true,
  closeOnClick: true,
  drag: true,
  pauseOnHover: true,
  progressBar: true,
  progressBarColor: '#4FD37B',
  transitionIn: 'fadeInRight',
  transitionOut: 'fadeOutRight',
  zindex: 100_000,
}

// iziToast (1.6) writes the title and message with textContent: they are shown
// as plain text, so they must not be HTML-escaped here (an apostrophe would
// show as &#39;). User names stay safe without it.
export function showPeerlyToast({ title, message }: PeerlyToastOptions) {
  iziToast.show({
    ...peerlyToastSettings,
    title,
    message,
  })
}
