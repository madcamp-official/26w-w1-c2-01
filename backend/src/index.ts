import { createServer } from 'node:http'
import { createApp } from './app.js'
import { finalizeExpiredDecisions } from './jury.js'
import { attachSocket } from './socket.js'

const origin = new URL(process.env.APP_ORIGIN || 'http://localhost:3000').origin
const app = createApp(origin)
const server = createServer(app)
attachSocket(server, origin)
const port = Number(process.env.PORT ?? 8080)
server.listen(port, () => console.log(`API listening on http://localhost:${port}`))
const finalizeTimer = setInterval(() => {
  void finalizeExpiredDecisions().catch(error => console.error('Decision finalization failed', error instanceof Error ? error.message : 'unknown error'))
}, 10_000)
finalizeTimer.unref()
