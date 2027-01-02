import type { Category } from './category'

export interface WaitingResult {
  kind: 'waiting'
  title: string
  role: 'owner' | 'voter'
  status: 'voting' | 'extra'
  completed: number
  target: number
  deadline: string
  createdAt?: string
}

export interface FinalResult {
  kind: 'final'
  category?: Category
  title: string
  description: string
  imageUrl?: string
  outcome: '다수결 추천' | '공동 추천' | '합의 추천' | '단독 추천' | '유효 투표 없음'
  winnerOptionIds: string[]
  totalVotes: number
  validVotes: number
  options: { id: string; label: string; votes: number; reasons: string[] }[]
  myOptionId?: string
  achievements: ('결정적 한 표' | '소수 의견' | '만장일치')[]
}

export type ResultView = WaitingResult | FinalResult | { kind: 'denied' | 'login' | 'missing' }
