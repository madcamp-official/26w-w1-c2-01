import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: { proxy: { '/api': process.env.API_PROXY_TARGET || 'http://localhost:8080' } },
  plugins: [react(), tailwindcss()],
})