import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const GATEWAY = process.env.VITE_OPENCLAW_URL ?? 'http://localhost:18789'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/__openclaw': {
        target: GATEWAY,
        changeOrigin: true,
      },
      '/ws': {
        target: GATEWAY.replace(/^http/, 'ws'),
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
