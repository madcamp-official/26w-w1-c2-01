import type { Prisma } from './generated/prisma/client.js'

// Load only the caller's participation, shared by detail and attachment reads.
export function decisionAccess(userId: number, now: Date) {
  return {
    authorId: true, status: true, closesAt: true,
    matchings: {
      where: {
        userId,
        OR: [
          { status: 'ACTIVE', expiresAt: { gt: now } },
          { vote: { isNot: null } },
        ],
      },
      select: { status: true, vote: { select: { optionId: true } } },
    },
  } satisfies Prisma.DecisionSelect
}

type Access = Prisma.DecisionGetPayload<{ select: ReturnType<typeof decisionAccess> }>

export function canReadDecision(row: Access, userId: number, now: Date) {
  const open = row.status !== 'CLOSED' && row.closesAt > now
  return row.authorId === userId || row.matchings.some(m =>
    m.vote || (open && m.status === 'ACTIVE'),
  )
}
