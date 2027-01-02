import { createHash } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import { getDb } from './db.js'

const publicType: Record<string, string> = {
  DECISION_COMPLETED: 'decision:completed',
  VOTE_COMPLETED: 'vote:completed',
}
const messages: Record<string, string> = {
  DECISION_COMPLETED: '등록한 고민의 판정이 완료되었습니다.',
  VOTE_COMPLETED: '참여한 고민의 판정이 완료되었습니다.',
}
const clients = new Map<number, Set<WebSocket>>()
const digest = (token: string) => createHash('sha256').update(token).digest()

function accessToken(req: IncomingMessage) {
  const cookie = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith('accessToken='))
  const token = cookie?.slice('accessToken='.length)
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined
}

export function attachSocket(server: Server, origin: string) {
  const allowedOrigins = new Set([origin])
  if (process.env.NODE_ENV !== 'production') allowedOrigins.add('http://localhost:3000')
  const wss = new WebSocketServer({ noServer: true })
  server.on('upgrade', async (req, socket, head) => {
    let pathname: string
    try { pathname = new URL(req.url ?? '/', 'http://localhost').pathname } catch { socket.destroy(); return }
    if (pathname !== '/api/socket') { socket.destroy(); return }
    if (req.headers.origin && !allowedOrigins.has(req.headers.origin)) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return }
    const token = accessToken(req)
    const session = token && await getDb().session.findUnique({
      where: { accessTokenHash: digest(token), revokedAt: null, expiresAt: { gt: new Date() } },
      select: { userId: true },
    }).catch(() => null)
    if (!session) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return }
    wss.handleUpgrade(req, socket, head, ws => {
      const userClients = clients.get(session.userId) ?? new Set<WebSocket>()
      userClients.add(ws)
      clients.set(session.userId, userClients)
      ws.on('close', () => {
        userClients.delete(ws)
        if (!userClients.size) clients.delete(session.userId)
      })
    })
  })

  let cursor = 0
  void getDb().notification.aggregate({ _max: { id: true } }).then(result => { cursor = result._max.id ?? 0 })
  const timer = setInterval(() => {
    void (async () => {
      const rows = await getDb().notification.findMany({
        where: { id: { gt: cursor } }, orderBy: { id: 'asc' }, take: 500,
        select: { id: true, userId: true, type: true, decisionId: true, createdAt: true, readAt: true, decision: { select: { title: true } } },
      })
      for (const row of rows) {
        cursor = Math.max(cursor, row.id)
        const payload = JSON.stringify({ notificationId: row.id, type: publicType[row.type] ?? row.type,
          decisionId: row.decisionId, title: row.decision.title, message: messages[row.type] ?? '', createdAt: row.createdAt, readAt: row.readAt })
        for (const client of clients.get(row.userId) ?? []) if (client.readyState === WebSocket.OPEN) client.send(payload)
      }
    })().catch(error => console.error('Socket notification delivery failed', error instanceof Error ? error.message : 'unknown error'))
  }, 1000)
  timer.unref()
  return wss
}
