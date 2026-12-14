import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// In the Docker dev stack, the browser reaches Vite through nginx on https://localhost:8443,
// so the HMR websocket must go back through that port over TLS.
const behindProxy = process.env.VITE_BEHIND_PROXY === '1'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    modulePreload: {
      // Safari can warn about this initial hint even though the entry imports the runtime.
      resolveDependencies: (_filename, dependencies, { hostType }) =>
        hostType === 'html'
          ? dependencies.filter((dependency) => !/(^|\/)rolldown-runtime-/.test(dependency))
          : dependencies,
    },
  },
  server: {
    hmr: behindProxy ? { protocol: 'wss', clientPort: 8443 } : undefined,
    // Fallback for running Vite on its own (npm run dev outside Docker)
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_PROXY_TARGET ?? 'http://localhost:3000',
        changeOrigin: true,
        // Also the chat and analytics sockets
        ws: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
        // The backend sets the refresh cookie on /auth; the browser calls /api/auth.
        cookiePathRewrite: { '/auth': '/api/auth' },
      },
    },
  },
})
