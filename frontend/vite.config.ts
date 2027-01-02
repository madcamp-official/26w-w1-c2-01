import { defineConfig } from 'vite'

import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const target = process.env.API_PROXY_TARGET || 'https://test1206-api.madcamp-kaist.org'
const isLocalTarget = ['localhost', '127.0.0.1'].includes(new URL(target).hostname)

// The deployed backend only accepts requests from its own site origin.
const localOrigin = 'http://localhost:3000'
const siteOrigin = 'https://test1206.madcamp-kaist.org'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    strictPort: true,
    allowedHosts: ['test1206.madcamp-kaist.org'],
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml',
        '**/.git/**', '**/backend/uploads/**',
      ],
    },
    proxy: {
      '/api/': {
        target,
        // A local backend needs the original Host; the deployed one is routed by its own Host.
        changeOrigin: !isLocalTarget,
        ws: true,
        configure(proxy) {
          if (isLocalTarget) return
          proxy.on('proxyReq', (proxyReq, req) => {
            // Ask the backend to return Google logins started here to localhost.
            if (req.headers.host === 'localhost:3000' && req.url?.startsWith('/api/auth/google')) {
              proxyReq.setHeader('x-dev-host', 'localhost:3000')
            }
            if (req.headers.origin === localOrigin) proxyReq.setHeader('origin', siteOrigin)
          })
          proxy.on('proxyReqWs', (proxyReq, req) => {
            if (req.headers.origin === localOrigin) proxyReq.setHeader('origin', siteOrigin)
          })
        },
      },
    },
  },
})
