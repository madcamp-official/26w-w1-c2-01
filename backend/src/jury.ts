import { likeFields, likeState } from './likes.js'
import { Router } from 'express'
import { z } from 'zod'
import { badgesFor } from './badges.js'
import { getDb } from './db.js'
import { Prisma } from './generated/prisma/client.js'
import { fail, requireUser } from './session.js'

const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(0xffffffff))
const voteInput = z.object({ optionId: z.int().positive().max(0xffffffff), reason: z.string().trim().max(500).optional() })
const matchingLifetimeMs = 5 * 60_000

export const matching = Router()
matching.use(requireUser)

async function finalizeLockedDecision(tx: Prisma.TransactionClient, decisionId: number, now: Date) {
  const decision = await tx.decision.findUnique({ where: { id: decisionId }, select: { id: true, authorId: true, jurySize: true, status: true } })
  if (!decision || decision.status === 'CLOSED') return
  const votes = await tx.vote.findMany({ where: { decisionId }, select: { optionId: true, userId: true } })
  const totals = new Map<number, number>()
  for (const vote of votes) totals.set(vote.optionId, (totals.get(vote.optionId) ?? 0) + 1)
  const highest = Math.max(0, ...totals.values())
  const winnerIds = [...totals].filter(([, count]) => count === highest && highest > 0).map(([optionId]) => optionId)
  const verdict = highest === 0 ? 'NO_VOTES' : votes.length === 1 ? 'SINGLE'
    : winnerIds.length > 1 ? 'JOINT' : votes.length < decision.jurySize ? 'CONSENSUS' : 'WINNER'
  await tx.decision.update({ where: { id: decisionId }, data: { status: 'CLOSED', closedAt: now, verdict } })
  await tx.matching.updateMany({ where: { decisionId, status: 'ACTIVE' }, data: { status: 'EXPIRED' } })

  await tx.notification.createMany({
    data: [
      { decisionId, userId: decision.authorId, type: 'DECISION_COMPLETED' },
      ...votes.map(({ userId }) => ({ decisionId, userId, type: 'VOTE_COMPLETED' as const })),
    ],
    skipDuplicates: true,
  })
}

export async function finalizeExpiredDecisions() {
  const db = getDb()
  const now = new Date()
  const due = await db.decision.findMany({ where: { status: { not: 'CLOSED' }, closesAt: { lte: now } }, select: { id: true }, take: 100 })
  for (const { id: decisionId } of due) {
    await db.$transaction(async tx => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${decisionId} FOR UPDATE`)
      await finalizeLockedDecision(tx, decisionId, now)
    })
  }
}

matching.post('/', async (_req, res) => {
  const db = getDb()
  const userId: number = res.locals.user.id
  const now = new Date()
  await db.matching.updateMany({
    where: { userId, status: 'ACTIVE', expiresAt: { lte: now } }, data: { status: 'EXPIRED' },
  })
  const existing = await db.matching.findFirst({
    where: { userId, status: 'ACTIVE', expiresAt: { gt: now }, decision: { status: 'VOTING', closesAt: { gt: now } } },
    orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true },
  })
  if (existing) {
    return res.json({ ...existing, canVote: true })
  }

  const candidateRows = await db.$queryRaw<Array<{ id: number }>>(Prisma.sql`
    SELECT d.id FROM decisions d
    LEFT JOIN matchings m ON m.decision_id = d.id
      AND (m.status = 'VOTED' OR (m.status = 'ACTIVE' AND m.expires_at > ${now}))
    WHERE d.status = 'VOTING' AND d.closes_at > ${now} AND d.author_id <> ${userId}
      AND NOT EXISTS (SELECT 1 FROM author_blocks b WHERE b.blocker_id = ${userId} AND b.author_id = d.author_id)
      AND NOT EXISTS (SELECT 1 FROM matchings old WHERE old.decision_id = d.id AND old.user_id = ${userId})
    GROUP BY d.id, d.status, d.jury_size, d.closes_at
    HAVING COUNT(m.id) < d.jury_size
    ORDER BY RAND()
    LIMIT 20
  `)
  for (const candidate of candidateRows) {
    const decisionId = Number(candidate.id)
    let assigned: { id: number; decisionId: number; expiresAt: Date } | null
    try {
      assigned = await db.$transaction(async tx => {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`)
        await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${decisionId} FOR UPDATE`)
        const now = new Date()
        const decision = await tx.decision.findUnique({ where: { id: decisionId, author: { blockedBy: { none: { blockerId: userId } } } }, select: { id: true, authorId: true, status: true, jurySize: true, closesAt: true } })
        if (!decision || decision.authorId === userId || decision.closesAt <= now || decision.status !== 'VOTING') return null
        const previous = await tx.matching.findFirst({ where: { decisionId: decision.id, userId } })
        if (previous) return null
        const occupied = await tx.matching.count({ where: { decisionId: decision.id, OR: [{ status: 'VOTED' }, { status: 'ACTIVE', expiresAt: { gt: now } }] } })
        if (occupied >= decision.jurySize) return null
        const expiresAt = new Date(Math.min(now.getTime() + matchingLifetimeMs, decision.closesAt.getTime()))
        const row = await tx.matching.create({ data: {
          decisionId: decision.id, userId, status: 'ACTIVE', expiresAt,
        }, select: { id: true, decisionId: true, expiresAt: true } })
        return row
      })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
      const concurrent = await db.matching.findFirst({
        where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
        orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true },
      })
      if (concurrent) return res.json({ ...concurrent, canVote: true })
      continue
    }
    if (assigned) return res.status(201).json({ ...assigned, canVote: true })
    const concurrent = await db.matching.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
      orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true },
    })
    if (concurrent) return res.json({ ...concurrent, canVote: true })
  }
  res.status(204).end()
})

matching.post('/:id/skip', async (req, res) => {
  const parsed = id.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '배정 ID를 확인해 주세요.')
  const userId: number = res.locals.user.id
  const row = await getDb().matching.findFirst({ where: { id: parsed.data, userId }, select: { id: true, decisionId: true, status: true, expiresAt: true } })
  if (!row) return fail(res, 404, 'NOT_FOUND', '배정 정보를 찾을 수 없습니다.')
  const result = await getDb().$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${row.decisionId} FOR UPDATE`)
    const now = new Date()
    const current = await tx.matching.findUnique({ where: { id: row.id }, select: { status: true, expiresAt: true } })
    const decision = await tx.decision.findUnique({ where: { id: row.decisionId }, select: { status: true, closesAt: true } })
    if (!decision || decision.status === 'CLOSED' || decision.closesAt <= now) return 'CLOSED' as const
    if (!current || current.status !== 'ACTIVE' || current.expiresAt <= now) return 'EXPIRED' as const
    await tx.matching.update({ where: { id: row.id }, data: { status: 'SKIPPED' } })
    return 'OK' as const
  })
  if (result === 'CLOSED') return fail(res, 410, 'DECISION_CLOSED', '이미 종료된 고민입니다.')
  if (result === 'EXPIRED') return fail(res, 410, 'MATCHING_EXPIRED', '배정이 만료되었습니다.')
  res.status(204).end()
})

export const juryDecisions = Router()
juryDecisions.post('/:id/votes', requireUser, async (req, res) => {
  const parsedId = id.safeParse(req.params.id)
  const body = voteInput.safeParse(req.body)
  if (!parsedId.success || !body.success) return fail(res, 400, 'INVALID_REQUEST', '투표 내용을 확인해 주세요.')
  const userId: number = res.locals.user.id
  const result = await getDb().$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${parsedId.data} FOR UPDATE`)
    const now = new Date()
    const decision = await tx.decision.findUnique({ where: { id: parsedId.data }, select: { status: true, closesAt: true, jurySize: true } })
    if (!decision) return { error: 'NOT_FOUND' as const }
    if (decision.status === 'CLOSED' || decision.closesAt <= now) return { error: 'CLOSED' as const }
    const active = await tx.matching.findFirst({ where: { decisionId: parsedId.data, userId }, select: { id: true, status: true, expiresAt: true } })
    if (!active) return { error: 'NO_MATCHING' as const }
    if (active.status === 'VOTED') return { error: 'ALREADY_VOTED' as const }
    if (active.status !== 'ACTIVE' || active.expiresAt <= now) return { error: 'EXPIRED' as const }
    const option = await tx.option.findFirst({ where: { id: body.data.optionId, decisionId: parsedId.data }, select: { id: true } })
    if (!option) return { error: 'INVALID_OPTION' as const }
    try {
      await tx.vote.create({ data: { decisionId: parsedId.data, userId, matchingId: active.id, optionId: option.id, reason: body.data.reason } })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return { error: 'ALREADY_VOTED' as const }
      throw error
    }
    await tx.matching.update({ where: { id: active.id }, data: { status: 'VOTED' } })
    const voteCount = await tx.vote.count({ where: { decisionId: parsedId.data } })
    if (voteCount >= decision.jurySize) await finalizeLockedDecision(tx, parsedId.data, now)
    return { voteCount, status: voteCount >= decision.jurySize ? 'CLOSED' : 'VOTING' }
  })
  if ('error' in result) {
    if (result.error === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
    if (result.error === 'CLOSED') return fail(res, 410, 'DECISION_CLOSED', '이미 종료된 고민입니다.')
    if (result.error === 'NO_MATCHING') return fail(res, 403, 'FORBIDDEN', '배정된 배심원만 투표할 수 있습니다.')
    if (result.error === 'EXPIRED') return fail(res, 410, 'MATCHING_EXPIRED', '배정이 만료되었습니다.')
    if (result.error === 'INVALID_OPTION') return fail(res, 400, 'INVALID_OPTION', '선택지 ID를 확인해 주세요.')
    return fail(res, 409, 'ALREADY_VOTED', '이미 투표한 고민입니다.')
  }
  res.status(201).json({ myOptionId: body.data.optionId, status: result.status, voteCount: result.voteCount })
})

juryDecisions.get('/:id/result', async (req, res) => {
  const parsedId = id.safeParse(req.params.id)
  if (!parsedId.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const userId: number | null = res.locals.user?.id ?? null
  const now = new Date()
  const row = await getDb().decision.findUnique({ where: { id: parsedId.data }, select: {
    ...likeFields(userId), authorId: true, status: true, closesAt: true, jurySize: true, verdict: true,
    options: { orderBy: { position: 'asc' }, select: { id: true } },
    matchings: { where: { vote: { isNot: null } }, orderBy: { id: 'asc' },
      select: { userId: true, vote: { select: { id: true, optionId: true, reason: true } } } },
  } })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  const closed = row.status === 'CLOSED' || row.closesAt <= now
  if (!closed && (userId === null || (row.authorId !== userId && !row.matchings.some(matching => matching.userId === userId)))) return fail(res, userId === null ? 401 : 403, userId === null ? 'UNAUTHENTICATED' : 'FORBIDDEN', userId === null ? '로그인이 필요합니다.' : '접근 권한이 없습니다.')
  if (!closed) return fail(res, 409, 'RESULT_PENDING', '종료 후 결과를 확인해 주세요.')
  const votes = row.matchings.flatMap(matching => matching.vote ? [{ ...matching.vote, userId: matching.userId }] : [])
  const tally = row.options.map(option => ({ optionId: option.id, votes: votes.filter(vote => vote.optionId === option.id).length,
    reasons: votes.filter(vote => vote.optionId === option.id && vote.reason).map(vote => vote.reason!) }))
  const highest = Math.max(0, ...tally.map(item => item.votes))
  const winnerOptionIds = tally.filter(item => item.votes === highest && highest > 0).map(item => item.optionId)
  const verdict = row.verdict ?? (highest === 0 ? 'NO_VOTES' : votes.length === 1 ? 'SINGLE' : winnerOptionIds.length > 1 ? 'JOINT' : votes.length < row.jurySize ? 'CONSENSUS' : 'WINNER')
  const myVote = userId === null ? undefined : votes.find(vote => vote.userId === userId)
  const badges = userId === null ? [] : badgesFor(votes, row.jurySize, myVote)
  res.json({ ...likeState(row), verdict, winnerOptionIds, voteCount: votes.length, jurySize: row.jurySize, tally,
    myOptionId: myVote?.optionId ?? null, badges })
})

