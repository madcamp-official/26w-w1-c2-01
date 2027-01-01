import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { decisionAccess } from './decision-access.js'
import { getDb } from './db.js'
import { Prisma } from './generated/prisma/client.js'
import { fail, requireUser } from './session.js'

const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(0xffffffff))
const suggestionInput = z.object({ text: z.string().trim().min(1).refine(s => [...s].length <= 255) })
const voteInput = z.object({ optionId: z.int().positive().max(0xffffffff), reason: z.string().trim().max(500).optional() })
const matchingLifetimeMs = 5 * 60_000

export const matching = Router()
matching.use(requireUser)

async function finalizeLockedDecision(tx: Prisma.TransactionClient, decisionId: number, now: Date) {
  const decision = await tx.decision.findUnique({ where: { id: decisionId }, select: { id: true, authorId: true, jurySize: true, status: true } })
  if (!decision || decision.status === 'CLOSED') return
  const [options, votes] = await Promise.all([
    tx.option.findMany({ where: { decisionId }, orderBy: { position: 'asc' }, select: { id: true, proposedByMatchingId: true } }),
    tx.vote.findMany({ where: { decisionId }, orderBy: { id: 'asc' }, select: { id: true, optionId: true, userId: true } }),
  ])
  const totals = new Map<number, number>()
  for (const vote of votes) totals.set(vote.optionId, (totals.get(vote.optionId) ?? 0) + 1)
  const highest = Math.max(0, ...totals.values())
  const winnerIds = [...totals].filter(([, count]) => count === highest && highest > 0).map(([optionId]) => optionId)
  const verdict = highest === 0 ? 'NO_VOTES' : votes.length === 1 ? 'SINGLE'
    : winnerIds.length > 1 ? 'JOINT' : votes.length < decision.jurySize ? 'CONSENSUS' : 'WINNER'
  await tx.decision.update({ where: { id: decisionId }, data: { status: 'CLOSED', closedAt: now, verdict } })
  await tx.matching.updateMany({ where: { decisionId, status: 'ACTIVE' }, data: { status: 'EXPIRED' } })
  await tx.matching.updateMany({ where: { decisionId, suggestionStatus: 'PENDING' }, data: { suggestionStatus: 'EXPIRED' } })

  const recipients = new Map<string, { userId: number; type: 'DECISION_COMPLETED' | 'VOTE_COMPLETED' | 'SUGGESTION_WON' }>()
  recipients.set(`${decision.authorId}:DECISION_COMPLETED`, { userId: decision.authorId, type: 'DECISION_COMPLETED' })
  for (const vote of votes) recipients.set(`${vote.userId}:VOTE_COMPLETED`, { userId: vote.userId, type: 'VOTE_COMPLETED' })
  if (winnerIds.length === 1) {
    const winningOption = options.find(option => option.id === winnerIds[0])
    if (winningOption?.proposedByMatchingId) {
      const proposer = await tx.matching.findUnique({ where: { id: winningOption.proposedByMatchingId }, select: { userId: true } })
      if (proposer) recipients.set(`${proposer.userId}:SUGGESTION_WON`, { userId: proposer.userId, type: 'SUGGESTION_WON' })
    }
  }
  if (recipients.size) await tx.notification.createMany({
    data: [...recipients.values()].map(recipient => ({ ...recipient, decisionId })), skipDuplicates: true,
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
  const expired = await db.matching.findMany({
    where: { userId, status: 'ACTIVE', expiresAt: { lte: now } },
    select: { id: true, decisionId: true, suggestionStatus: true },
  })
  if (expired.length) {
    await db.$transaction(async tx => {
      for (const row of expired) {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${row.decisionId} FOR UPDATE`)
        await tx.matching.updateMany({ where: { id: row.id, status: 'ACTIVE', expiresAt: { lte: now } },
          data: { status: 'EXPIRED', suggestionStatus: row.suggestionStatus === 'PENDING' ? 'EXPIRED' : row.suggestionStatus } })
        if (row.suggestionStatus === 'PENDING') {
          await tx.decision.updateMany({ where: { id: row.decisionId, status: 'WAITING' }, data: { status: 'VOTING' } })
        }
      }
    })
  }
  const existing = await db.matching.findFirst({
    where: { userId, status: 'ACTIVE', expiresAt: { gt: now }, decision: { status: { in: ['WAITING', 'VOTING'] }, closesAt: { gt: now } } },
    orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true, suggestionStatus: true },
  })
  if (existing) {
    return res.json({ id: existing.id, decisionId: existing.decisionId, expiresAt: existing.expiresAt,
      canSuggest: existing.suggestionStatus === 'PENDING', canVote: existing.suggestionStatus !== 'PENDING' })
  }

  const candidateRows = await db.$queryRaw<Array<{ id: number }>>(Prisma.sql`
    SELECT d.id FROM decisions d
    LEFT JOIN matchings m ON m.decision_id = d.id AND m.status = 'ACTIVE' AND m.expires_at > ${now}
    WHERE d.status IN ('WAITING', 'VOTING') AND d.closes_at > ${now} AND d.author_id <> ${userId}
      AND NOT EXISTS (SELECT 1 FROM matchings old WHERE old.decision_id = d.id AND old.user_id = ${userId})
      AND (d.status = 'WAITING' OR (SELECT COUNT(*) FROM matchings occupied
        WHERE occupied.decision_id = d.id AND occupied.status IN ('ACTIVE', 'VOTED')
          AND (occupied.status = 'VOTED' OR occupied.expires_at > ${now})) < d.jury_size)
    GROUP BY d.id, d.status, d.jury_size, d.closes_at
    ORDER BY (d.jury_size - COUNT(m.id)) ASC, d.closes_at ASC, d.id ASC
    LIMIT 20
  `)
  for (const candidate of candidateRows) {
    const decisionId = Number(candidate.id)
    let assigned: { id: number; decisionId: number; expiresAt: Date; suggestionStatus: 'PENDING' | 'PROPOSED' | 'PASSED' | 'EXPIRED' | null } | null
    try {
      assigned = await db.$transaction(async tx => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${decisionId} FOR UPDATE`)
      const decision = await tx.decision.findUnique({ where: { id: decisionId }, select: { id: true, authorId: true, status: true, allowSuggestion: true, jurySize: true, closesAt: true } })
      if (!decision || decision.authorId === userId || decision.closesAt <= now || (decision.status !== 'WAITING' && decision.status !== 'VOTING')) return null
      let first = decision.status === 'WAITING' && decision.allowSuggestion
      if (decision.status === 'WAITING') {
        const pending = await tx.matching.findFirst({ where: { decisionId: decision.id, suggestionStatus: 'PENDING' }, select: { id: true, status: true, expiresAt: true } })
        if (pending && pending.status === 'ACTIVE' && pending.expiresAt > now) return null
        if (pending) {
          await tx.matching.update({ where: { id: pending.id }, data: { status: 'EXPIRED', suggestionStatus: 'EXPIRED' } })
          await tx.decision.update({ where: { id: decision.id }, data: { status: 'VOTING' } })
          decision.status = 'VOTING'
          first = false
        }
      }
      const previous = await tx.matching.findFirst({ where: { decisionId: decision.id, userId } })
      if (previous) return null
      const occupied = await tx.matching.count({ where: { decisionId: decision.id, OR: [{ status: 'VOTED' }, { status: 'ACTIVE', expiresAt: { gt: now } }] } })
      if (decision.status === 'VOTING' && occupied >= decision.jurySize) return null
      const expiresAt = new Date(Math.min(now.getTime() + matchingLifetimeMs, decision.closesAt.getTime()))
      const row = await tx.matching.create({ data: {
        decisionId: decision.id, userId, status: 'ACTIVE', expiresAt,
        suggestionStatus: first ? 'PENDING' : null,
      }, select: { id: true, decisionId: true, expiresAt: true, suggestionStatus: true } })
      if (decision.status === 'WAITING' && !first) await tx.decision.update({ where: { id: decision.id }, data: { status: 'VOTING' } })
      return row
      })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
      const concurrent = await db.matching.findFirst({
        where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
        orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true, suggestionStatus: true },
      })
      if (concurrent) return res.json({ id: concurrent.id, decisionId: concurrent.decisionId, expiresAt: concurrent.expiresAt,
        canSuggest: concurrent.suggestionStatus === 'PENDING', canVote: concurrent.suggestionStatus !== 'PENDING' })
      continue
    }
    if (assigned) return res.status(201).json({ id: assigned.id, decisionId: assigned.decisionId,
      expiresAt: assigned.expiresAt, canSuggest: assigned.suggestionStatus === 'PENDING',
      canVote: assigned.suggestionStatus !== 'PENDING' })
    const concurrent = await db.matching.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
      orderBy: { id: 'desc' }, select: { id: true, decisionId: true, expiresAt: true, suggestionStatus: true },
    })
    if (concurrent) return res.json({ id: concurrent.id, decisionId: concurrent.decisionId, expiresAt: concurrent.expiresAt,
      canSuggest: concurrent.suggestionStatus === 'PENDING', canVote: concurrent.suggestionStatus !== 'PENDING' })
  }
  res.status(204).end()
})

matching.post('/:id/skip', async (req, res) => {
  const parsed = id.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '배정 ID를 확인해 주세요.')
  const userId: number = res.locals.user.id
  const now = new Date()
  const result = await getDb().$transaction(async tx => {
    const row = await tx.matching.findFirst({ where: { id: parsed.data, userId }, select: { id: true, decisionId: true, status: true, expiresAt: true, suggestionStatus: true } })
    if (!row) return 'NOT_FOUND' as const
    await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${row.decisionId} FOR UPDATE`)
    const current = await tx.matching.findUnique({ where: { id: row.id }, select: { status: true, expiresAt: true, suggestionStatus: true } })
    const decision = await tx.decision.findUnique({ where: { id: row.decisionId }, select: { status: true, closesAt: true } })
    if (!decision || decision.status === 'CLOSED' || decision.closesAt <= now) return 'CLOSED' as const
    if (!current || current.status !== 'ACTIVE' || current.expiresAt <= now) return 'EXPIRED' as const
    await tx.matching.update({ where: { id: row.id }, data: { status: 'SKIPPED', suggestionStatus: current.suggestionStatus === 'PENDING' ? 'EXPIRED' : current.suggestionStatus } })
    if (decision.status === 'WAITING') await tx.decision.update({ where: { id: row.decisionId }, data: { status: 'VOTING' } })
    return 'OK' as const
  })
  if (result === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', '배정 정보를 찾을 수 없습니다.')
  if (result === 'CLOSED') return fail(res, 410, 'DECISION_CLOSED', '이미 종료된 고민입니다.')
  if (result === 'EXPIRED') return fail(res, 410, 'MATCHING_EXPIRED', '배정이 만료되었습니다.')
  res.status(204).end()
})

export const juryDecisions = Router()
juryDecisions.use(requireUser)
juryDecisions.post('/:id/suggestion', (req, res) => submitSuggestion(req, res, false))
juryDecisions.post('/:id/suggestion/skip', (req, res) => submitSuggestion(req, res, true))

async function submitSuggestion(req: Request, res: Response, pass: boolean) {
  const parsedId = id.safeParse(req.params.id)
  if (!parsedId.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const parsed = pass ? null : suggestionInput.safeParse(req.body)
  if (parsed && !parsed.success) return fail(res, 400, 'INVALID_REQUEST', '선택지 내용을 확인해 주세요.')
  const userId: number = res.locals.user.id
  const now = new Date()
  try {
    const result = await getDb().$transaction(async tx => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${parsedId.data} FOR UPDATE`)
      const decision = await tx.decision.findUnique({ where: { id: parsedId.data }, select: { id: true, status: true, closesAt: true, allowSuggestion: true } })
      if (!decision) return { error: 'NOT_FOUND' as const }
      if (decision.status === 'CLOSED' || decision.closesAt <= now) return { error: 'CLOSED' as const }
      if (!decision.allowSuggestion) return { error: 'CLOSED_SUGGESTION' as const }
      const first = await tx.matching.findFirst({ where: { decisionId: decision.id, suggestionStatus: { not: null } }, select: { id: true, userId: true, status: true, expiresAt: true, suggestionStatus: true } })
      if (!first) return { error: 'NOT_FIRST' as const }
      if (first.userId !== userId) return { error: 'NOT_FIRST' as const }
      if (first.status !== 'ACTIVE' || first.expiresAt <= now || first.suggestionStatus === 'EXPIRED') return { error: 'EXPIRED' as const }
      if (!decision.allowSuggestion || first.suggestionStatus !== 'PENDING') return { error: 'CLOSED_SUGGESTION' as const }
      if (!pass && parsed?.success) {
        const nextPosition = await tx.option.count({ where: { decisionId: decision.id } })
        await tx.option.create({ data: { decisionId: decision.id, text: parsed.data.text, position: nextPosition, proposedByMatchingId: first.id } })
        await tx.matching.update({ where: { id: first.id }, data: { suggestionStatus: 'PROPOSED' } })
      } else {
        await tx.matching.update({ where: { id: first.id }, data: { suggestionStatus: 'PASSED' } })
      }
      await tx.decision.update({ where: { id: decision.id }, data: { status: 'VOTING' } })
      return { options: await tx.option.findMany({ where: { decisionId: decision.id }, orderBy: { position: 'asc' }, select: { id: true, text: true } }) }
    })
    if ('error' in result) {
      if (result.error === 'NOT_FOUND') return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
      if (result.error === 'CLOSED') return fail(res, 410, 'DECISION_CLOSED', '이미 종료된 고민입니다.')
      if (result.error === 'NOT_FIRST') return fail(res, 403, 'NOT_FIRST_JUROR', '첫 번째 배심원만 제안 권한을 사용할 수 있습니다.')
      if (result.error === 'EXPIRED') return fail(res, 410, 'SUGGESTION_EXPIRED', '선택지 제안 권한이 만료되었습니다.')
      return fail(res, 409, 'SUGGESTION_CLOSED', '선택지가 이미 확정되었습니다.')
    }
    res.status(pass ? 200 : 201).json({ status: 'VOTING', options: result.options })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return fail(res, 409, 'DUPLICATE_OPTION', '이미 등록된 선택지입니다.')
    throw error
  }
}

juryDecisions.post('/:id/votes', async (req, res) => {
  const parsedId = id.safeParse(req.params.id)
  const body = voteInput.safeParse(req.body)
  if (!parsedId.success || !body.success) return fail(res, 400, 'INVALID_REQUEST', '투표 내용을 확인해 주세요.')
  const userId: number = res.locals.user.id
  const now = new Date()
  const result = await getDb().$transaction(async tx => {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM decisions WHERE id = ${parsedId.data} FOR UPDATE`)
    const decision = await tx.decision.findUnique({ where: { id: parsedId.data }, select: { status: true, closesAt: true, jurySize: true } })
    if (!decision) return { error: 'NOT_FOUND' as const }
    if (decision.status === 'CLOSED' || decision.closesAt <= now) return { error: 'CLOSED' as const }
    if (decision.status !== 'VOTING') return { error: 'PENDING' as const }
    const active = await tx.matching.findFirst({ where: { decisionId: parsedId.data, userId }, select: { id: true, status: true, expiresAt: true } })
    if (!active) return { error: 'NO_MATCHING' as const }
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
    if (result.error === 'PENDING') return fail(res, 409, 'SUGGESTION_PENDING', '선택지가 아직 확정되지 않았습니다.')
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
  const userId: number = res.locals.user.id
  const now = new Date()
  const row = await getDb().decision.findUnique({ where: { id: parsedId.data }, select: {
    ...decisionAccess(userId, now), jurySize: true, verdict: true,
    options: { orderBy: { position: 'asc' }, select: { id: true } },
    matchings: { where: { OR: [{ vote: { isNot: null } }, { suggestionStatus: 'PROPOSED' }] }, orderBy: { id: 'asc' },
      select: { userId: true, status: true, suggestionStatus: true, suggestion: { select: { id: true } }, vote: { select: { id: true, optionId: true, reason: true } } } },
  } })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  if (row.authorId !== userId && !row.matchings.some(matching => matching.userId === userId)) return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')
  if (row.status !== 'CLOSED' && row.closesAt > now) return fail(res, 409, 'RESULT_PENDING', '종료 후 결과를 확인해 주세요.')
  const votes = row.matchings.flatMap(matching => matching.vote ? [{ ...matching.vote, userId: matching.userId, suggestedOptionId: matching.suggestion?.id }] : [])
  const tally = row.options.map(option => ({ optionId: option.id, votes: votes.filter(vote => vote.optionId === option.id).length,
    reasons: votes.filter(vote => vote.optionId === option.id && vote.reason).map(vote => vote.reason!) }))
  const highest = Math.max(0, ...tally.map(item => item.votes))
  const winnerOptionIds = tally.filter(item => item.votes === highest && highest > 0).map(item => item.optionId)
  const verdict = row.verdict ?? (highest === 0 ? 'NO_VOTES' : votes.length === 1 ? 'SINGLE' : winnerOptionIds.length > 1 ? 'JOINT' : votes.length < row.jurySize ? 'CONSENSUS' : 'WINNER')
  const myVote = votes.find(vote => vote.userId === userId)
  const badges: string[] = []
  if (myVote) {
    const proposedOptionId = myVote.suggestedOptionId
    if (proposedOptionId && winnerOptionIds.length === 1 && winnerOptionIds[0] === proposedOptionId) badges.push('WILDCARD_WIN')
    if (!winnerOptionIds.includes(myVote.optionId)) badges.push('MINORITY')
    if (votes.length === row.jurySize && winnerOptionIds.length === 1) badges.push('UNANIMOUS')
    if (votes.at(-1)?.userId === userId) {
      const before = new Map<number, number>()
      for (const vote of votes.slice(0, -1)) before.set(vote.optionId, (before.get(vote.optionId) ?? 0) + 1)
      const oldHigh = Math.max(0, ...before.values())
      const oldTops = [...before.values()].filter(v => v === oldHigh).length
      if (oldTops > 1 && winnerOptionIds.length === 1) badges.push('CASTING_VOTE')
    }
  }
  res.json({ verdict, winnerOptionIds, voteCount: votes.length, jurySize: row.jurySize, tally,
    myOptionId: myVote?.optionId ?? null, badges })
})

