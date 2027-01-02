import type { Category } from './category'

export interface VoteOption { id: string; label: string }

export interface VoteDetail {
  id: string
  title: string
  description: string
  imageUrl?: string
  options: VoteOption[]
  deadline: string
  createdAt?: string
  category?: Category
  participantLimit: number
  participantCount: number
  phase: 'ready' | 'voted' | 'closed' | 'denied'
  myChoice?: string
}
