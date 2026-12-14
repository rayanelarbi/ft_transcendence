import { defineConfig } from 'vitest/config'

// Kept apart from vite.config.ts: the unit tests cover plain TypeScript, so they need
// neither the React nor the Tailwind plugin, nor a DOM.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
