import { mockDecisions } from './decisions'
import { readVote, myProposalHistory } from './voting'
import type { FinalResult, ResultView } from '../types/result'

// 명시된 테스트 결과만 표시한다. 집계 규칙과 성과 판정은 서버 연동 대상이다.
const examples: Record<string, Pick<FinalResult, 'outcome' | 'winnerOptionIds' | 'myOptionId' | 'achievements'> & { counts: number[]; myActivity?: { role: 'owner' | 'voter'; at: string }; target?: number; myProposalId?: string }> = {
  'demo-majority': { myActivity: { role: 'voter', at: '2026-12-13T10:00:00Z' }, outcome: '다수결 추천', counts: [2,1,0], winnerOptionIds: ['park'], myOptionId: 'museum', achievements: ['소수 의견'] },
  'demo-joint': { outcome: '공동 추천', counts: [2,2,0], winnerOptionIds: ['park','museum'], achievements: [] },
  'demo-consensus': { myActivity: { role: 'voter', at: '2026-12-15T10:00:00Z' }, outcome: '합의 추천', counts: [2,0,0], winnerOptionIds: ['park'], myOptionId: 'park', achievements: ['만장일치'] },
  'demo-solo': { outcome: '단독 추천', counts: [0,1,0], winnerOptionIds: ['museum'], achievements: [] },
  'demo-none': { myActivity: { role: 'owner', at: '2026-12-12T10:00:00Z' }, target: 3, outcome: '유효 투표 없음', counts: [0,0,0], winnerOptionIds: [], achievements: [] },
  'demo-suggestion': { myProposalId: 'library', myActivity: { role: 'voter', at: '2026-12-14T10:00:00Z' }, outcome: '다수결 추천', counts: [1,0,2], winnerOptionIds: ['library'], myOptionId: 'library', achievements: ['제안 채택','결정적 한 표'] },
}
const demoDeadline = new Date(Date.now() + 3600000).toISOString()
export async function readResult(id: string): Promise<ResultView> {
  if (id === 'demo-login') return { kind: 'login' }
  if (id === 'demo-error') throw new Error('조회 실패')
  if (id === 'demo-extra') return { kind: 'waiting', role: 'owner', title: '주말 나들이 장소', status: 'extra', completed: 2, target: 3, deadline: demoDeadline }
  const example = Object.hasOwn(examples,id) ? examples[id] : undefined
  if (example) {
    const options = [{id:'park',label:'공원'}, {id:'museum',label:'박물관'}, {id:'library',label:'도서관'}]
      .map((o,i) => ({ ...o, votes: example.counts[i], suggested: o.id === 'library' }))
    const validVotes = example.counts.reduce((a,b) => a+b,0)
    return { kind: 'final', title: '주말 나들이 장소', description: '오후에 가볍게 다녀올 곳을 골라주세요.',
      outcome: example.outcome, winnerOptionIds: example.winnerOptionIds, options, validVotes, totalVotes: validVotes,
      myOptionId: example.myOptionId, achievements: example.achievements,
      reasons: validVotes > 1 ? ['가까워서 여유롭게 다녀올 수 있어요.'] : [] }
  }
  const own = mockDecisions.find(d => d.id === id)
  if (own) return { kind: 'waiting', title: own.title, role: 'owner', status: 'voting', completed: 0, target: own.participantLimit, deadline: own.deadline }
  const vote = await readVote(id)
  if (!vote) return { kind: 'missing' }
  if (vote === 'denied' || (!vote.myChoice && !myProposalHistory().some(p => p.id === id))) return { kind: 'denied' }
  return { kind: 'waiting', title: vote.title, role: vote.myChoice ? 'voter' : 'proposer', status: 'voting', completed: vote.participantCount, target: vote.participantLimit, deadline: vote.deadline }
}

export function myFinalHistory() {
  return Object.entries(examples).flatMap(([id, item]) =>
    item.myActivity ? [{ id, ...item.myActivity, target: item.target, myProposalId: item.myProposalId }] : [])
}
