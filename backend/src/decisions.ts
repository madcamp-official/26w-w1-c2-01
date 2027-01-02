import { likeFields, likeState, updateLike } from './likes.js'
import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { canReadDecision, decisionAccess } from './decision-access.js'
import { getDb } from './db.js'
import { DecisionCategory, DecisionStatus, Prisma } from './generated/prisma/client.js'
import { fail, requireUser } from './session.js'

const id = z.int().positive().max(0xffffffff)
const pathId = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id)
const page = z.object({
  status: z.enum(DecisionStatus).optional(),
  category: z.enum(DecisionCategory).optional(),
  cursor: pathId.optional(),
  limit: pathId.pipe(z.number().max(100)).default(20),
})
const text = (max: number) => z.string().trim().min(1).refine(s => [...s].length <= max)
const distinct = (values: unknown[]) => new Set(values).size === values.length
const newDecision = z.object({
  title: text(100),
  description: z.string().trim().min(1).refine(s => Buffer.byteLength(s) <= 65535),
  category: z.enum(DecisionCategory).default('ETC'),
  options: z.array(text(255)).min(2).max(65535).refine(distinct),
  jurySize: z.int().min(1).max(65535).default(3),
  closesAt: z.iso.datetime().transform(s => new Date(s)).refine(d => d.getTime() > Date.now()),
  imageIds: z.array(id).max(65535).refine(distinct).default([]),
})

class InvalidImage extends Error {}

async function create(authorId: number, input: z.infer<typeof newDecision>) {
  const { options, imageIds, ...fields } = input
  return getDb().$transaction(async tx => {
    const decision = await tx.decision.create({
      data: {
        ...fields, authorId, weightDueAt: new Date(),
        status: 'VOTING',
        options: { createMany: { data: options.map((text, position) => ({ text, position })) } },
      },
      select: { id: true, status: true, category: true, createdAt: true },
    })

    // Claim images in ID order to avoid lock inversion, preserving display order.
    const images = imageIds.map((id, position) => ({ id, position })).sort((a, b) => a.id - b.id)
    for (const { id, position } of images) {
      const result = await tx.image.updateMany({
        where: { id, uploaderId: authorId, decisionId: null },
        data: { decisionId: decision.id, position },
      })
      if (!result.count) throw new InvalidImage()
    }
    return decision
  })
}

export const decisions = Router()

function invalidOptions(res: Response) {
  fail(res, 400, 'INVALID_OPTIONS', '서로 다른 선택지를 2개 이상 입력해 주세요.')
}

decisions.post('/', requireUser, async (req, res) => {
  const parsed = newDecision.safeParse(req.body)
  if (!parsed.success) {
    if (parsed.error.issues.some(issue => issue.path[0] === 'options')) return invalidOptions(res)
    return fail(res, 400, 'INVALID_REQUEST', '고민 내용, 정원, 마감 시각과 첨부 값을 확인해 주세요.')
  }
  try {
    res.status(201).json(await create(res.locals.user.id, parsed.data))
  } catch (error) {
    if (error instanceof InvalidImage) {
      return fail(res, 400, 'INVALID_IMAGE', '첨부할 수 없는 이미지입니다.')
    }
    // MySQL may treat distinct strings as equal under the options column collation.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return invalidOptions(res)
    }
    throw error
  }
})

decisions.put('/:id/like', requireUser, updateLike)
decisions.delete('/:id/like', requireUser, updateLike)

const summary = (userId?: number | null) => ({
  ...likeFields(userId),
  id: true, title: true, category: true, status: true, jurySize: true, closesAt: true, createdAt: true,
  _count: { select: { likes: true, matchings: { where: { vote: { isNot: null } } } } },
} satisfies Prisma.DecisionSelect)

type Summary = Prisma.DecisionGetPayload<{ select: ReturnType<typeof summary> }>

function toSummary(row: Summary, now: Date) {
  return {
    id: row.id, title: row.title, category: row.category, jurySize: row.jurySize, closesAt: row.closesAt, createdAt: row.createdAt,
    status: row.closesAt <= now ? 'CLOSED' : row.status,
    ...likeState(row),
    voteCount: row._count.matchings,
  }
}

// The deadline can pass before the finalization job persists the verdict.
function statusFilter(status: DecisionStatus | undefined, now: Date): Prisma.DecisionWhereInput {
  if (!status) return {}
  if (status === 'CLOSED') return { OR: [{ status }, { closesAt: { lte: now } }] }
  return { status, closesAt: { gt: now } }
}

async function list(req: Request, res: Response, authorId?: number) {
  const parsed = page.safeParse(req.query)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '목록 조회 조건을 확인해 주세요.')
  const { status, category, cursor, limit } = parsed.data
  if (!res.locals.user && status === 'VOTING') return fail(res, 401, 'UNAUTHENTICATED', '로그인이 필요합니다.')
  const now = new Date()
  const rows = await getDb().decision.findMany({
    where: {
      author: res.locals.user ? { blockedBy: { none: { blockerId: res.locals.user.id } } } : undefined,
      authorId, category, id: cursor ? { lt: cursor } : undefined, ...statusFilter(res.locals.user ? status : 'CLOSED', now) },
    orderBy: { id: 'desc' }, take: limit + 1, select: summary(res.locals.user?.id),
  })
  res.json({
    items: rows.slice(0, limit).map(row => toSummary(row, now)),
    nextCursor: rows.length > limit ? String(rows[limit - 1].id) : null,
  })
}

decisions.get('/', (req, res) => list(req, res))

export function listMyDecisions(req: Request, res: Response) {
  return list(req, res, res.locals.user.id)
}

decisions.get('/:id/status', requireUser, async (req, res) => {
  const parsed = pathId.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const row = await getDb().decision.findUnique({
    where: { id: parsed.data },
    select: {
      ...summary(res.locals.user.id),
      matchings: {
        where: { userId: res.locals.user.id, vote: { isNot: null } },
        select: { id: true }, take: 1,
      },
    },
  })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  const { status, voteCount, jurySize, closesAt } = toSummary(row, new Date())
  res.json({ status, voteCount, jurySize, closesAt, hasVoted: row.matchings.length > 0 })
})

decisions.get('/:id', async (req, res) => {
  const parsed = pathId.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const userId: number | null = res.locals.user?.id ?? null
  const now = new Date()
  const row = await getDb().decision.findUnique({
    where: { id: parsed.data },
    select: {
      ...summary(userId), ...decisionAccess(userId, now), description: true,
      images: { orderBy: { position: 'asc' }, select: { id: true } },
      options: { orderBy: { position: 'asc' }, select: { id: true, text: true } },
    },
  })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  const info = toSummary(row, now)
  if (!canReadDecision(row, userId, now)) {
    if (userId === null) return fail(res, 401, 'UNAUTHENTICATED', '로그인이 필요합니다.')
    return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')
  }
  const myOptionId = row.matchings.find(m => m.vote)?.vote?.optionId ?? null
  res.json({
    ...info, description: row.description,
    options: row.options, imageUrls: row.images.map(image => `/api/images/${image.id}`),
    myOptionId,
  })
})
