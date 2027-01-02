export interface VoteOption { id: string; label: string; suggested?: boolean }

export interface VoteDetail {
  id: string
  title: string
  description: string
  imageUrl?: string
  options: VoteOption[]
  deadline: string
  participantLimit: number
  participantCount: number
  phase: 'suggest' | 'waiting' | 'ready' | 'voted' | 'closed' | 'denied'
  myChoice?: string
}
