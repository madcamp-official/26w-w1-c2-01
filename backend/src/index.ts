import { prepareWeights } from './personality-ai.js'
import { createServer } from 'node:http'
import { createApp } from './app.js'
import { finalizeExpiredDecisions } from './jury.js'
import { cleanDraftImages } from './images.js'
import { cleanSessions } from './session.js'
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

async function runCleanup() {
  for (const task of [cleanSessions, cleanDraftImages]) {
    try {
      await task()
    } catch (error) {
      console.error(task.name, error instanceof Error ? error.name : 'unknown error')
    }
  }
  setTimeout(runCleanup, 60 * 60_000).unref()
}

void runCleanup()

async function runWeights() {
  try {
    await prepareWeights()
  } catch (error) {
    console.error('Option weighting failed', error instanceof Error ? error.name : 'unknown error')
  } finally {
    setTimeout(runWeights, 5000).unref()
  }
}
void runWeights()
