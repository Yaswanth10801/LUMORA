import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // One `.env` for the whole monorepo, at the repo root (`planner.md` Part 3.4).
  envDir: '../..',
  server: {
    port: 5173,
    // Vite must be allowed to serve @lumora/ui source from the workspace.
    fs: { allow: ['..', '../..'] },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
