import iziToast, { type IziToastSettings } from 'izitoast'
import 'izitoast/dist/css/iziToast.min.css'
import '../styles/toast.css'

type PeerlyToastOptions = {
  title: string
  message: string
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
    }
    return entities[character]
  })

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

export function showPeerlyToast({ title, message }: PeerlyToastOptions) {
  iziToast.show({
    ...peerlyToastSettings,
    title: escapeHtml(title),
    message: escapeHtml(message),
  })
}
