import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// This target is separate from the Pages build. Only imported assets are emitted.
export default defineConfig({
  root: 'gift',
  publicDir: false,
  base: './',
  plugins: [react()],
  build: { target: 'es2020', outDir: '../dist', emptyOutDir: true },
})
