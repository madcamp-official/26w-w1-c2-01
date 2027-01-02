export interface CreateDecisionInput {
  title: string
  description: string
  image: File | null
  options: string[]
  allowSuggestion: boolean
  participantLimit: number
  deadline: string
}

export interface MockDecision extends CreateDecisionInput {
  id: string
  status: 'MATCHING'
  createdAt: string
}