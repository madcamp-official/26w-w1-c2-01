import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { getDb } from './db.js'
import { DecisionStatus, Prisma } from './generated/prisma/client.js'
import { fail, requireUser } from './session.js'

const id = z.int().positive().max(0xffffffff)
const pathId = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id)
const page = z.object({
  status: z.enum(DecisionStatus).optional(),
  cursor: pathId.optional(),
  limit: pathId.pipe(z.number().max(100)).default(20),
})
const text = (max: number) => z.string().trim().min(1).refine(s => [...s].length <= max)
const distinct = (values: unknown[]) => new Set(values).size === values.length
const newDecision = z.object({
  title: text(100),
  description: z.string().trim().min(1).refine(s => Buffer.byteLength(s) <= 65535),
  options: z.array(text(255)).min(2).max(65535).refine(distinct),
  allowSuggestion: z.boolean(),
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
        ...fields, authorId,
        status: input.allowSuggestion ? 'WAITING' : 'VOTING',
        options: { createMany: { data: options.map((text, position) => ({ text, position })) } },
      },
      select: { id: true, status: true },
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
decisions.use(requireUser)

function invalidOptions(res: Response) {
  fail(res, 400, 'INVALID_OPTIONS', '서로 다른 선택지를 2개 이상 입력해 주세요.')
}

decisions.post('/', async (req, res) => {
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

const summary = {
  id: true, title: true, status: true, jurySize: true, closesAt: true,
  _count: { select: { matchings: { where: { vote: { isNot: null } } } } },
} satisfies Prisma.DecisionSelect

type Summary = Prisma.DecisionGetPayload<{ select: typeof summary }>

function toSummary(row: Summary, now: Date) {
  return {
    id: row.id, title: row.title, jurySize: row.jurySize, closesAt: row.closesAt,
    status: row.closesAt <= now ? 'CLOSED' : row.status,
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
  const { status, cursor, limit } = parsed.data
  const now = new Date()
  const rows = await getDb().decision.findMany({
    where: { authorId, id: cursor ? { lt: cursor } : undefined, ...statusFilter(status, now) },
    orderBy: { id: 'desc' }, take: limit + 1, select: summary,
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

decisions.get('/:id/status', async (req, res) => {
  const parsed = pathId.safeParse(req.params.id)
  if (!parsed.success) return fail(res, 400, 'INVALID_REQUEST', '고민 ID를 확인해 주세요.')
  const row = await getDb().decision.findUnique({
    where: { id: parsed.data },
    select: {
      ...summary,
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
  const userId: number = res.locals.user.id
  const now = new Date()
  const row = await getDb().decision.findUnique({
    where: { id: parsed.data },
    select: {
      ...summary, authorId: true, description: true, allowSuggestion: true,
      images: { orderBy: { position: 'asc' }, select: { storageKey: true } },
      options: { orderBy: { position: 'asc' }, select: { id: true, text: true } },
      matchings: {
        where: {
          userId,
          OR: [
            { status: 'ACTIVE', expiresAt: { gt: now } },
            { suggestionStatus: 'PROPOSED' },
            { vote: { isNot: null } },
          ],
        },
        select: { status: true, suggestionStatus: true, vote: { select: { optionId: true } } },
      },
    },
  })
  if (!row) return fail(res, 404, 'NOT_FOUND', '고민을 찾을 수 없습니다.')
  const info = toSummary(row, now)
  const allowed = row.authorId === userId || row.matchings.some(m =>
    m.vote || m.suggestionStatus === 'PROPOSED' || (info.status !== 'CLOSED' && m.status === 'ACTIVE'),
  )
  if (!allowed) return fail(res, 403, 'FORBIDDEN', '접근 권한이 없습니다.')
  res.json({
    ...info, description: row.description, allowSuggestion: row.allowSuggestion,
    options: row.options, imageUrls: row.images.map(image => image.storageKey),
    myOptionId: row.matchings.find(m => m.vote)?.vote?.optionId ?? null,
  })
})
