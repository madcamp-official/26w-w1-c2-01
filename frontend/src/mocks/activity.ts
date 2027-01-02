import { mockDecisions } from './decisions'
import { myFinalHistory, readResult } from './results'
import { myVoteHistory, myProposalHistory } from './voting'
import type { FinalResult } from '../types/result'

interface Entry {
  id: string
  role: 'owner' | 'voter' | 'proposer'
  at: string
  accepted?: boolean
  proposal?: string
  choice?: string
  myProposalId?: string
  target?: number
}

export interface ActivityItem extends Entry {
  title: string
  status: '진행 중' | '추가 참여자 대기' | '완료' | '유효 투표 없음'
  finished: boolean
  count: number
  winners?: string[]
  achievements?: FinalResult['achievements']
}

export type ActivityResponse = { kind: 'login' } | { kind: 'list'; items: ActivityItem[] }

export async function readMyActivity(): Promise<ActivityResponse> {
  const entries: Entry[] = [
    ...mockDecisions.map(d => ({ id: d.id, role: 'owner' as const, at: d.createdAt })),
    ...myVoteHistory(), ...myProposalHistory(), ...myFinalHistory(),
  ]
  const items: ActivityItem[] = []
  for (const entry of entries) {
    const result = await readResult(entry.id)
    if (result.kind === 'login') return {kind: 'login'}
    if (result.kind === 'waiting') {
      items.push({ ...entry, title: result.title, finished: false, count: result.completed,
        target: result.target, status: result.status === 'extra' ? '추가 참여자 대기' : '진행 중' })
    } else if (result.kind === 'final') {
      items.push({ ...entry, title: result.title, finished: true, count: result.totalVotes,
        status: result.validVotes ? '완료' : '유효 투표 없음',
        winners: result.options.filter(o => result.winnerOptionIds.includes(o.id)).map(o => o.label),
        choice: result.options.find(o => o.id === result.myOptionId)?.label,
        achievements: result.achievements })
      const proposed = result.options.find(option => option.id === entry.myProposalId)
      if (proposed) {
        items.push({ ...items[items.length - 1], role: 'proposer', proposal: proposed.label, accepted: result.winnerOptionIds.includes(proposed.id) })
      }
    }
  }
  return { kind: 'list', items: items.sort((a,b) => Date.parse(b.at) - Date.parse(a.at)) }
}
