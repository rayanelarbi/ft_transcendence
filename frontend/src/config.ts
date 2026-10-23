const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'

export default {
  BACKEND_URL: backendUrl.replace(/\/$/, ''),
} as const
