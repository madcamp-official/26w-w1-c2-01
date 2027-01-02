import type { Category } from './category'

export interface CreateDecisionInput {
  category: Category
  title: string
  description: string
  image: File | null
  options: string[]
  deadline: string
}

export interface MockDecision extends CreateDecisionInput {
  id: string
  status: 'MATCHING'
  createdAt: string
  participantLimit: number
}
