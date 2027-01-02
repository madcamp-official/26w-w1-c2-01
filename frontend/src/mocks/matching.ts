import type { MatchedDecision } from '../types/matching'
import { assignMockDecision } from './voting'

export async function findMatch(skipId?: string): Promise<MatchedDecision | null> {
  const match = assignMockDecision(skipId)
  if (!match) return null
  const { id, title, description, imageUrl, deadline, participantCount, participantLimit } = match
  return { id, title, description, imageUrl, deadline, participantCount, participantLimit,
    options: match.options.map(o => o.label), canSuggest: match.phase === 'suggest' }
}
