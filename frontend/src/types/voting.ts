export interface VoteOption { id: string; label: string }

export interface VoteDetail {
  id: string
  title: string
  description: string
  imageUrl?: string
  options: VoteOption[]
  deadline: string
  participantLimit: number
  participantCount: number
  phase: 'ready' | 'voted' | 'closed' | 'denied'
  myChoice?: string
}
