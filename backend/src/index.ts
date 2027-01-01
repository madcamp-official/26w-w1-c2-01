import express from 'express'

const app = express()
const port = Number(process.env.PORT ?? 8080)

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ status: 'ok' })
})

app.listen(port, () => console.log(`API listening on http://localhost:${port}`))
