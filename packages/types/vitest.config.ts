import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    /* ⚠️ Source only. `dist/` holds two compiled copies of every file in `src/`,
       and Vitest's default `include` would happily collect the specs from all
       three — the same assertions passing three times, one of them against
       whatever the last build emitted rather than what the source says now. */
    include: ['src/**/*.spec.ts'],
  },
})
