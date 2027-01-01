import { Router, type Response } from 'express'
import { z } from 'zod'
import { getDb } from './db.js'
import { DecisionStatus, Prisma } from './generated/prisma/client.js'
import { listMyDecisions } from './decisions.js'
import { fail, requireUser } from './session.js'

export const users = Router()
users.use(requireUser)
users.get('/me/decisions', listMyDecisions)
users.get('/me/votes', listMyVotes)

function validUsername(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{3,20}$/.test(value)
}

function invalidUsername(res: Response) {
  fail(res, 400, 'INVALID_USERNAME', '아이디는 영문, 숫자, 밑줄로 3~20자까지 입력해 주세요.')
}

users.get('/me', (_req, res) => {
  res.json(res.locals.user)
})

users.get('/duplication', async (req, res) => {
  const { username } = req.query
  if (!validUsername(username)) return invalidUsername(res)
  const user = await getDb().user.findUnique({ where: { username }, select: { id: true } })
  res.json({ available: !user })
})

users.put('/me/username', async (req, res) => {
  const username = req.body?.username
  if (!validUsername(username)) return invalidUsername(res)

  const db = getDb()
  const id: number = res.locals.user.id
  try {
    const updated = await db.user.updateMany({ where: { id, username: null }, data: { username } })
    if (!updated.count) {
      const saved = await db.user.findUniqueOrThrow({ where: { id }, select: { username: true } })
      if (saved.username !== username) {
        return fail(res, 409, 'USERNAME_LOCKED', '등록한 아이디는 변경할 수 없습니다.')
      }
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      return fail(res, 409, 'USERNAME_TAKEN', '이미 사용 중인 아이디입니다.')
    }
    throw error
  }
  res.json({ username })
})

const voteQuery = z.object({
  cursor: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(0xffffffff)).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(100)).default(20),
  status: z.enum(DecisionStatus).optional(),
})

async function listMyVotes(req: import('express').Request, res: Response) {
  const parsed = voteQuery.safeParse(req.query)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '투표 기록 조회 조건을 확인해 주세요.')

  const { cursor, limit, status } = parsed.data
  const now = new Date()
  const rows = await getDb().$queryRaw<Array<{
    voteId: number
    decisionId: number
    optionId: number
    suggestedOptionId: number | null
    votedAt: Date
    title: string
    status: DecisionStatus
    closesAt: Date
    jurySize: number
    verdict: string | null
  }>>(Prisma.sql`
    SELECT v.id AS voteId, v.decision_id AS decisionId, v.option_id AS optionId,
      proposed.id AS suggestedOptionId, v.created_at AS votedAt, d.title, d.status,
      d.closes_at AS closesAt, d.jury_size AS jurySize, d.verdict
    FROM votes v
    JOIN decisions d ON d.id = v.decision_id
    JOIN matchings m ON m.id = v.matching_id AND m.decision_id = v.decision_id
    LEFT JOIN options proposed ON proposed.proposed_by_matching_id = m.id
      AND proposed.decision_id = d.id
    WHERE v.user_id = ${res.locals.user.id}
      ${cursor ? Prisma.sql`AND v.id < ${cursor}` : Prisma.empty}
      ${status === 'CLOSED'
        ? Prisma.sql`AND (d.status = 'CLOSED' OR d.closes_at <= ${now})`
        : status
          ? Prisma.sql`AND d.status = ${status} AND d.closes_at > ${now}`
          : Prisma.empty}
    ORDER BY v.id DESC
    LIMIT ${limit + 1}
  `)

  const pageRows = rows.slice(0, limit)
  const closedDecisionIds = [...new Set(pageRows
    .filter(row => row.status === 'CLOSED' || row.closesAt <= now)
    .map(row => Number(row.decisionId)))]
  const rawVotes = closedDecisionIds.length
    ? await getDb().$queryRaw<Array<{ id: number; decisionId: number; optionId: number }>>(Prisma.sql`
        SELECT id, decision_id AS decisionId, option_id AS optionId
        FROM votes
        WHERE decision_id IN (${Prisma.join(closedDecisionIds)})
        ORDER BY id ASC
      `)
    : []
  const allVotes = rawVotes.map(vote => ({ id: Number(vote.id), decisionId: Number(vote.decisionId), optionId: Number(vote.optionId) }))
  const votesByDecision = new Map<number, typeof allVotes>()
  for (const vote of allVotes) {
    const decisionVotes = votesByDecision.get(vote.decisionId) ?? []
    decisionVotes.push(vote)
    votesByDecision.set(vote.decisionId, decisionVotes)
  }

  const items = pageRows.map(row => {
    const closed = row.status === 'CLOSED' || row.closesAt <= now
    const decisionVotes = votesByDecision.get(Number(row.decisionId)) ?? []
    const optionId = Number(row.optionId)
    const suggestedOptionId = row.suggestedOptionId === null ? null : Number(row.suggestedOptionId)
    const totals = new Map<number, number>()
    for (const vote of decisionVotes) totals.set(vote.optionId, (totals.get(vote.optionId) ?? 0) + 1)
    const highest = Math.max(0, ...totals.values())
    const winners = [...totals].filter(([, count]) => count === highest).map(([optionId]) => optionId)
    const badges: string[] = []
    if (closed && highest > 0) {
      if (suggestedOptionId !== null && winners.length === 1 && winners[0] === suggestedOptionId) {
        badges.push('WILDCARD_WIN')
      }
      if (!winners.includes(optionId)) badges.push('MINORITY')
      if (decisionVotes.length === Number(row.jurySize) && winners.length === 1) badges.push('UNANIMOUS')
      const userVote = decisionVotes.find(vote => vote.id === Number(row.voteId))
      if (userVote && decisionVotes.at(-1)?.id === userVote.id) {
        const previousTotals = new Map<number, number>()
        for (const vote of decisionVotes.slice(0, -1)) {
          previousTotals.set(vote.optionId, (previousTotals.get(vote.optionId) ?? 0) + 1)
        }
        const previousHighest = Math.max(0, ...previousTotals.values())
        const previousWinners = [...previousTotals.values()].filter(count => count === previousHighest).length
        if (previousWinners > 1 && winners.length === 1) badges.push('CASTING_VOTE')
      }
    }
    return {
      decisionId: Number(row.decisionId),
      title: row.title,
      status: closed ? 'CLOSED' : row.status,
      optionId,
      suggestedOptionId,
      votedAt: row.votedAt,
      verdict: closed ? row.verdict : null,
      badges,
    }
  })

  res.json({
    items,
    nextCursor: rows.length > limit ? String(Number(rows[limit - 1].voteId)) : null,
  })
}
