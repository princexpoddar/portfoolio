import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js ships in its own lazily loaded chunk (the hero terrain), about 200 kB gzipped.
    chunkSizeWarningLimit: 800,
  },
})
