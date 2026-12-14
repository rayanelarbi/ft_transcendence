const backendUrl = import.meta.env.VITE_BACKEND_URL || '/api'

export default {
  BACKEND_URL: backendUrl.replace(/\/$/, ''),
} as const
