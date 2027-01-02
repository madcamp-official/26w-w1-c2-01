import type { RequestHandler } from 'express'
import { getDb } from './db.js'
import { Prisma } from './generated/prisma/client.js'
import { fail } from './session.js'

export function likeFields(userId?: number | null) {
  return {
    _count: { select: { likes: true } },
    likes: { where: { userId: userId ?? { in: [] } }, select: { id: true } },
  } satisfies Prisma.DecisionSelect
}

export function likeState(row: Prisma.DecisionGetPayload<{ select: ReturnType<typeof likeFields> }>) {
  return { likeCount: row._count.likes, isLiked: row.likes.length > 0 }
}

export const updateLike: RequestHandler = async (req, res) => {
  const decisionId = Number(req.params.id)
  if (!/^[1-9]\d*$/.test(String(req.params.id)) || decisionId > 0xffffffff) {
    return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  }
  const userId: number = res.locals.user.id
  const isLiked = req.method === 'PUT'
  const result = await getDb().$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${decisionId} FOR UPDATE`)
    const row = await tx.decision.findUnique({
      where: { id: decisionId }, select: { status: true, closesAt: true },
    })
    if (!row) return 'missing'
    if (row.status !== 'CLOSED' && row.closesAt > new Date()) return 'pending'
    const data = { userId, decisionId }
    if (isLiked) {
      await tx.decisionLike.upsert({ where: { userId_decisionId: data }, create: data, update: {} })
    } else {
      await tx.decisionLike.deleteMany({ where: data })
    }
    return { likeCount: await tx.decisionLike.count({ where: { decisionId } }), isLiked }
  })
  if (result === 'missing') return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  if (result === 'pending') return fail(res, 409, 'RESULT_PENDING', '종료된 고민에만 공감할 수 있습니다.')
  res.json(result)
}
