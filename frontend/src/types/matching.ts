import type { MockDecision } from './decision'

export interface MatchedDecision extends Pick<MockDecision,
  'id' | 'title' | 'description' | 'options' | 'deadline' | 'participantLimit'> {
  imageUrl?: string
  participantCount: number
  canSuggest: boolean
}
