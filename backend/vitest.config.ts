import { defineConfig } from 'vitest/config'

// Unit tests only: nothing here needs Postgres, SMTP or the 42 API
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
})
