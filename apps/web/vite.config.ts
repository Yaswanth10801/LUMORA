import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Vite must be allowed to serve @lumora/ui source from the workspace.
    fs: { allow: ['..', '../..'] },
  },
})
