export interface WaitingResult {
  kind: 'waiting'
  title: string
  role: 'owner' | 'voter'
  /** Set only for the author; a juror who has not voted yet can open the case too. */
  canDelete?: boolean
  status: 'voting' | 'extra'
  completed: number
  target: number
  deadline: string
  createdAt?: string
  description?: string
  imageUrl?: string
}

export interface FinalResult {
  kind: 'final'
  title: string
  description: string
  imageUrl?: string
  outcome: '다수결 추천' | '공동 추천' | '합의 추천' | '단독 추천' | '유효 투표 없음'
  winnerOptionIds: string[]
  totalVotes: number
  validVotes: number
  options: { id: string; label: string; votes: number; reasons: string[] }[]
  myOptionId?: string
}

export type ResultView = WaitingResult | FinalResult | { kind: 'denied' | 'login' | 'missing' }
