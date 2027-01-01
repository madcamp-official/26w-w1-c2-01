import { fileURLToPath } from 'node:url'
import express from 'express'

const app = express()
const port = Number(process.env.PORT ?? 3000)

app.get('/', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../../frontend/index.html', import.meta.url)))
})

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ status: 'ok' })
})

app.listen(port, () => console.log(`API listening on http://localhost:${port}`))
