import { defineConfig } from 'vite'

export default defineConfig({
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
      '/api': 'http://127.0.0.1:8080',
    },
  },
})
