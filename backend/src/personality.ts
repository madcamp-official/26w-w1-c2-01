import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { getDb } from './db.js'
import { fail } from './session.js'
import { analyze, AnalysisError, summarizeVotes } from './personality-ai.js'

export const personality = Router()
const select = {
  id: true,
  mbti: true,
  title: true,
  scores: true,
  description: true,
  traits: true,
  voteCount: true,
  createdAt: true,
} as const

async function progress(userId: number) {
  const db = getDb()
  const [total, last, profile] = await db.$transaction([
    db.vote.aggregate({ where: { userId }, _count: true, _max: { id: true } }),
    db.personalityAnalysis.findFirst({
      where: { userId },
      orderBy: { id: 'desc' },
      select: { voteCount: true, createdAt: true },
    }),
    db.personalityProfile.findUnique({ where: { userId }, select: { lockedUntil: true } }),
  ])
  const requiredVoteCount = last ? last.voteCount + 5 : 15
  const remainingVoteCount = Math.max(0, requiredVoteCount - total._count)
  const analyzing = (profile?.lockedUntil?.getTime() ?? 0) > Date.now()
  return {
    lastVoteId: total._max.id,
    status: {
      voteCount: total._count,
      requiredVoteCount,
      remainingVoteCount,
      analyzing,
      canAnalyze: !analyzing && remainingVoteCount === 0,
      lastAnalyzedAt: last?.createdAt ?? null,
    },
  }
}

personality.get('/status', async (_req, res) => {
  res.json((await progress(res.locals.user.id)).status)
})

personality.post('/', async (req, res) => {
  if (req.body?.consent !== true) return fail(res, 400, 'CONSENT_REQUIRED', '분석에 동의해 주세요.')
  const db = getDb()
  const userId: number = res.locals.user.id
  const token = randomUUID()
  const busy = () => fail(res, 409, 'ANALYSIS_BUSY', '이미 분석 중입니다.')
  const now = new Date()
  await db.personalityProfile.createMany({ data: [{ userId }], skipDuplicates: true })
  const lock = await db.personalityProfile.updateMany({
    where: { userId, OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
    data: { lockToken: token, lockedUntil: new Date(now.getTime() + 90000) },
  })
  if (!lock.count) return busy()
  const where = { userId, lockToken: token }
  const release = { lockToken: null, lockedUntil: null }
  let saved = false
  try {
    const { lastVoteId, status } = await progress(userId)
    if (!lastVoteId || status.remainingVoteCount)
      return fail(res, 409, 'MORE_VOTES_REQUIRED', '투표가 더 필요합니다.')
    const counts = await summarizeVotes(userId, lastVoteId)
    if (counts.votes !== status.voteCount)
      return fail(res, 409, 'VOTES_CHANGED', '투표 내역이 변경되었습니다. 다시 시도해 주세요.')
    const result = await analyze(counts)
    const row = await db.$transaction(async (tx) => {
      const owned = await tx.personalityProfile.updateMany({ where, data: release })
      if (!owned.count) return null
      return tx.personalityAnalysis.create({
        data: { userId, ...result, lastVoteId, voteCount: status.voteCount },
        select,
      })
    })
    if (!row) return busy()
    saved = true
    res.status(201).json(row)
  } catch (error) {
    if (error instanceof AnalysisError) return fail(res, error.status, error.code, error.message)
    throw error
  } finally {
    if (!saved) await db.personalityProfile.updateMany({ where, data: release })
  }
})

personality.get('/', async (_req, res) => {
  res.json(
    await getDb().personalityAnalysis.findFirst({
      where: { userId: res.locals.user.id },
      orderBy: { id: 'desc' },
      select,
    }),
  )
})

personality.get('/history', async (req, res) => {
  const parsed = z
    .object({
      cursor: z.coerce.number().int().positive().max(0xffffffff).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    })
    .safeParse(req.query)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '조회 조건을 확인해 주세요.')
  const { cursor, limit } = parsed.data
  const rows = await getDb().personalityAnalysis.findMany({
    where: { userId: res.locals.user.id, id: cursor ? { lt: cursor } : undefined },
    orderBy: { id: 'desc' },
    take: limit + 1,
    select,
  })
  res.json({
    items: rows.slice(0, limit),
    nextCursor: rows.length > limit ? String(rows[limit - 1].id) : null,
  })
})

personality.get('/profile', async (_req, res) => {
  const profile = await getDb().personalityProfile.findUnique({
    where: { userId: res.locals.user.id },
    select: { analysis: { select } },
  })
  res.json(profile?.analysis ?? null)
})

personality.put('/profile', async (req, res) => {
  const id = z.int().positive().max(0xffffffff).safeParse(req.body?.analysisId)
  if (!id.success) return fail(res, 400, 'INVALID_REQUEST', '분석 ID를 확인해 주세요.')
  const userId: number = res.locals.user.id
  const db = getDb()
  const row = await db.personalityAnalysis.findUnique({ where: { id: id.data, userId }, select })
  if (!row) return fail(res, 404, 'NOT_FOUND', '분석 기록을 찾을 수 없습니다.')
  await db.personalityProfile.update({ where: { userId }, data: { analysisId: row.id } })
  res.json(row)
})

personality.delete('/profile', async (_req, res) => {
  await getDb().personalityProfile.updateMany({
    where: { userId: res.locals.user.id },
    data: { analysisId: null },
  })
  res.status(204).end()
})
