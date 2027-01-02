import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { getDb } from './db.js'
import { canReadDecision, decisionAccess } from './decision-access.js'
import { Prisma, ReportReason } from './generated/prisma/client.js'
import { fail, requireUser } from './session.js'

const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(0xffffffff))
const report = z.object({
  reason: z.enum(ReportReason),
  detail: z.string().trim().max(500).optional(),
}).refine(input => input.reason !== 'OTHER' || !!input.detail)

export const moderation = Router()
const target: RequestHandler = async (req, res, next) => {
  const parsed = id.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const userId = res.locals.user.id
  const now = new Date()
  const row = await getDb().decision.findUnique({
    where: { id: parsed.data }, select: decisionAccess(userId, now),
  })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  if (row.authorId === userId) return fail(res, 403, 'SELF_TARGET', '본인의 고민에는 사용할 수 없습니다.')
  if (!canReadDecision(row, userId, now)) {
    if (req.method === 'PUT') {
      const existing = await getDb().authorBlock.findFirst({
        where: { blockerId: userId, decisionId: parsed.data }, select: { id: true },
      })
      if (existing) return res.json(existing)
    }
    return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')
  }
  res.locals.decisionId = parsed.data
  res.locals.authorId = row.authorId
  next()
}

moderation.post('/decisions/:id/reports', requireUser, target, async (req, res) => {
  const input = report.safeParse(req.body)
  if (!input.success) return fail(res, 400, 'INVALID_REQUEST', '신고 사유와 내용을 확인해 주세요.')
  try {
    const saved = await getDb().report.create({
      data: {
        reporterId: res.locals.user.id, decisionId: res.locals.decisionId,
        reason: input.data.reason, detail: input.data.detail || null,
      },
      select: { id: true },
    })
    res.status(201).json(saved)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return fail(res, 409, 'ALREADY_REPORTED', '이미 신고한 고민입니다.')
    }
    throw error
  }
})

moderation.put('/decisions/:id/block', requireUser, target, async (_req, res) => {
  const blockerId: number = res.locals.user.id
  const { authorId, decisionId } = res.locals
  const block = await getDb().$transaction(async tx => {
    // Serialize with new assignments for this juror.
    await tx.$queryRaw(Prisma.sql`SELECT id FROM users WHERE id = ${blockerId} FOR UPDATE`)
    const saved = await tx.authorBlock.upsert({
      where: { blockerId_authorId: { blockerId, authorId } },
      create: { blockerId, authorId, decisionId }, update: {}, select: { id: true },
    })
    await tx.matching.updateMany({
      where: { userId: blockerId, status: 'ACTIVE', decision: { authorId } },
      data: { status: 'SKIPPED' },
    })
    return saved
  })
  res.json(block)
})

moderation.get('/users/me/blocks', requireUser, async (_req, res) => {
  const items = await getDb().authorBlock.findMany({
    where: { blockerId: res.locals.user.id }, orderBy: { id: 'desc' },
    select: { id: true, decisionId: true, createdAt: true },
  })
  res.json({ items })
})

moderation.delete('/users/me/blocks/:id', requireUser, async (req, res) => {
  const parsed = id.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '차단 ID를 확인해 주세요.')
  const result = await getDb().authorBlock.deleteMany({
    where: { id: parsed.data, blockerId: res.locals.user.id },
  })
  if (!result.count) return fail(res, 404, 'NOT_FOUND', '차단 기록을 찾을 수 없습니다.')
  res.status(204).end()
})
