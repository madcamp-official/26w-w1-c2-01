import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { getDb } from './db.js'
import { fail, requireUser } from './session.js'

const pathId = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(0xffffffff))
const querySchema = z.object({
  cursor: pathId.optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(100)).default(20),
})
const publicType: Record<string, string> = {
  DECISION_COMPLETED: 'decision:completed',
  VOTE_COMPLETED: 'vote:completed',
  SUGGESTION_WON: 'suggestion:won',
}
const messages: Record<string, string> = {
  DECISION_COMPLETED: '등록한 고민의 판정이 완료되었습니다.',
  VOTE_COMPLETED: '참여한 고민의 판정이 완료되었습니다.',
  SUGGESTION_WON: '제안한 선택지가 최종 선택되었습니다.',
}

export const notifications = Router()
notifications.use(requireUser)

notifications.get('/', async (req, res) => {
  const parsed = querySchema.safeParse(req.query)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '알림 조회 조건을 확인해 주세요.')
  const { cursor, limit } = parsed.data
  const rows = await getDb().notification.findMany({
    where: { userId: res.locals.user.id, id: cursor ? { lt: cursor } : undefined },
    orderBy: { id: 'desc' }, take: limit + 1,
    select: { id: true, type: true, decisionId: true, createdAt: true, readAt: true, decision: { select: { title: true } } },
  })
  res.json({
    items: rows.slice(0, limit).map(row => ({ notificationId: row.id, type: publicType[row.type] ?? row.type,
      decisionId: row.decisionId, title: row.decision.title, message: messages[row.type] ?? '', createdAt: row.createdAt, readAt: row.readAt })),
    nextCursor: rows.length > limit ? String(rows[limit - 1].id) : null,
  })
})

notifications.get('/unread-count', async (_req, res) => {
  const unreadCount = await getDb().notification.count({ where: { userId: res.locals.user.id, readAt: null } })
  res.json({ unreadCount })
})

notifications.patch('/read-all', async (_req, res) => {
  await getDb().notification.updateMany({ where: { userId: res.locals.user.id, readAt: null }, data: { readAt: new Date() } })
  res.status(204).end()
})

notifications.patch('/:id/read', async (req: Request, res: Response) => {
  const parsed = pathId.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '알림 ID를 확인해 주세요.')
  const result = await getDb().notification.updateMany({
    where: { id: parsed.data, userId: res.locals.user.id, readAt: null }, data: { readAt: new Date() },
  })
  if (!result.count) {
    const exists = await getDb().notification.findFirst({ where: { id: parsed.data, userId: res.locals.user.id }, select: { id: true } })
    if (!exists) return fail(res, 404, 'NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다.')
  }
  res.status(204).end()
})
