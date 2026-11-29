import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the app from /<repo-name>/.
// Change this if your repo is not called "finance-tracker".
export default defineConfig({
  plugins: [react()],
  base: '/finance-tracker/',
})
