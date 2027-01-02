import type { Prisma } from './generated/prisma/client.js'

// Load only the caller's participation, shared by detail and attachment reads.
export function decisionAccess(userId: number | null, now: Date) {
  return {
    authorId: true, status: true, closesAt: true,
    matchings: {
      where: {
        userId: userId ?? { in: [] },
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

export function canReadDecision(row: Access, userId: number | null, now: Date) {
  if (row.status === 'CLOSED' || row.closesAt <= now) return true
  return userId !== null && (row.authorId === userId || row.matchings.length > 0)
}
