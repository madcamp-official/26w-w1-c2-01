import type { VoteDetail } from '../types/voting'
import { mockDecisions } from './decisions'

const startedAt = Date.now()
const samples = [
  { id: 'sample-weekend', title: '주말 오후를 어떻게 보낼까요?', description: '두 시간 정도 혼자 쉬고 싶어요. 둘 다 집에서 걸어갈 수 있어요.',
    options: ['동네 책방 가기', '공원 산책하기'], hours: 2, participants: [], allowSuggestion: true },
  { id: 'sample-notebook', title: '노트 표지 색을 골라주세요', description: '한 학기 동안 쓸 노트예요. 두 색 중 어떤 쪽이 좋을까요?',
    imageUrl: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 100"><rect width="160" height="100" fill="#8fae9b"/><rect x="160" width="160" height="100" fill="#819db8"/></svg>'),
    options: ['세이지 그린', '더스티 블루'], hours: 6, participants: ['guest-a'], allowSuggestion: true },
  { id: 'sample-class', title: '처음 배울 취미를 골라주세요', description: '평일 저녁에 한 번씩 수업을 들을 수 있어요.',
    options: ['도예', '드로잉'], hours: 12, participants: ['local-user'], allowSuggestion: false },
]


const fixtures = [...samples,
  { ...samples[0], id: 'sample-waiting', title: '산책 코스를 골라주세요', options: ['강변', '숲길'], hours: 18 },
  { ...samples[0], id: 'sample-closed', hours: -1 },
]

const records = fixtures.map(sample => {
  const options: VoteDetail['options'] = sample.options.map(label => ({ id: crypto.randomUUID(), label }))
  return {
    id: sample.id, title: sample.title, description: sample.description, imageUrl: sample.imageUrl,
    options, deadline: new Date(startedAt + sample.hours * 3600000).toISOString(),
    participantLimit: 3, participantCount: sample.participants.length,
    proposedAt: undefined as string | undefined,
    finalized: !sample.allowSuggestion || sample.participants.length > 0,
    first: sample.id === 'sample-weekend', assigned: false, skipped: false,
    ballot: sample.participants.includes('local-user') ? { optionId: options[0].id, reason: '', votedAt: new Date(startedAt - 3600000).toISOString() } : undefined,
  }
})

type RecordItem = typeof records[number]

function phase(r: RecordItem): VoteDetail['phase'] {
  if (r.ballot) return 'voted'
  if (Date.parse(r.deadline) <= Date.now() || r.participantCount >= r.participantLimit) return 'closed'
  if (!r.assigned || r.skipped) return 'denied'
  if (r.finalized) return 'ready'
  return r.first ? 'suggest' : 'waiting'
}

function detail(r: RecordItem): VoteDetail {
  const { id, title, description, imageUrl, deadline, participantCount, participantLimit } = r
  return { id, title, description, imageUrl, deadline, participantCount, participantLimit,
    options: r.options.map(option => ({ ...option })), phase: phase(r), myChoice: r.ballot?.optionId }
}

export function assignMockDecision(skipId?: string) {
  const previous = records.find(r => r.id === skipId)
  if (previous) previous.skipped = true
  const next = records.filter(r => !r.ballot && !r.skipped && Date.parse(r.deadline) > Date.now()
    && r.participantCount < r.participantLimit)
    .sort((a,b) => Date.parse(a.deadline) - Date.parse(b.deadline) || a.participantCount - b.participantCount)[0]
  if (!next) return null
  next.assigned = true
  return detail(next)
}

export async function readVote(id: string): Promise<VoteDetail | 'denied' | null> {
  const item = records.find(r => r.id === id)
  if (item) return detail(item)
  return mockDecisions.some(r => r.id === id) ? 'denied' : null
}

function requirePhase(id: string, expected: VoteDetail['phase']) {
  const item = records.find(r => r.id === id)
  if (!item || phase(item) !== expected) throw new Error('현재 참여 상태를 확인해 주세요.')
  return item
}

export async function finalizeOptions(id: string, suggestion?: string) {
  const item = requirePhase(id, 'suggest')
  if (suggestion !== undefined) {
    const label = suggestion.trim()
    if (!label || label.length > 80) throw new Error('선택지는 1~80자로 입력해 주세요.')
    if (item.options.some(o => o.label.toLowerCase() === label.toLowerCase())) throw new Error('이미 있는 선택지입니다.')
    item.proposedAt = new Date().toISOString()
    item.options.push({ id: crypto.randomUUID(), label, suggested: true })
  }
  item.finalized = true
  return detail(item)
}

export async function submitVote(id: string, optionId: string, reason: string) {
  const item = requirePhase(id, 'ready')
  if (!item.options.some(o => o.id === optionId)) throw new Error('선택지를 확인해 주세요.')
  item.ballot = { optionId, reason: reason.trim(), votedAt: new Date().toISOString() }
  item.participantCount++
  return detail(item)
}


export function myVoteHistory() {
  return records.flatMap(r => {
    if (!r.ballot) return []
    return [{ id: r.id, at: r.ballot.votedAt, role: 'voter' as const,
      choice: r.options.find(o => o.id === r.ballot?.optionId)?.label }]
  })
}

// 공개 기록실에 필요한 정보만 반환한다.
export function publicCaseRecords() {
  return records.map(({ id, title, description, options, imageUrl, deadline, participantCount, participantLimit }) =>
    ({ id, title, description, options: options.map(o => o.label), imageUrl, deadline, participantCount, participantLimit }))
}

export function myProposalHistory() {
  return records.flatMap(r => {
    const proposal = r.options.find(o => o.suggested)
    if (!proposal || !r.proposedAt) return []
    return [{ id: r.id, role: 'proposer' as const, at: r.proposedAt, proposal: proposal.label,
      choice: r.options.find(o => o.id === r.ballot?.optionId)?.label }]
  })
}