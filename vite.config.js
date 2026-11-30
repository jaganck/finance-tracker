import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the app from /<repo-name>/.
// Change this if your repo is not called "finance-tracker".
export default defineConfig({
  plugins: [react()],
  base: '/finance-tracker/',
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Firebase changes rarely, so it gets its own file and stays cached between updates.
        manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'], motion: ['motion/react'] },
      },
    },
  },
})
