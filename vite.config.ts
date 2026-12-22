import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // pdf-lib (~650 kB) memang dibutuhkan sejak awal untuk pratinjau; SheetJS dimuat terpisah.
  build: { chunkSizeWarningLimit: 800 },
})
