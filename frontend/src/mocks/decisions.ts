import type {
  CreateDecisionInput,
  MockDecision,
} from '../types/decision'

export const mockDecisions: MockDecision[] = []

export function createMockDecision(
  input: CreateDecisionInput
): MockDecision {
  const decision: MockDecision = {
    ...input,
    id: crypto.randomUUID(),
    status: 'MATCHING',
    participantLimit: 3, createdAt: new Date().toISOString(),
  }

  mockDecisions.push(decision)

  return decision
}