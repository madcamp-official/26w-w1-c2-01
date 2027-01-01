import type { MatchedDecision } from '../types/matching'
import { mockDecisions } from './decisions'

const startedAt = Date.now()
const viewer = 'local-user'
const skipped = new Set<string>()

const samples = [
  { id: 'sample-weekend', title: '주말 오후를 어떻게 보낼까요?', description: '두 시간 정도 혼자 쉬고 싶어요. 둘 다 집에서 걸어갈 수 있어요.',
    options: ['동네 책방 가기', '공원 산책하기'], hours: 2, participants: [], allowSuggestion: true },
  { id: 'sample-notebook', title: '노트 표지 색을 골라주세요', description: '한 학기 동안 쓸 노트예요. 두 색 중 어떤 쪽이 좋을까요?',
    imageUrl: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 100"><rect width="160" height="100" fill="#8fae9b"/><rect x="160" width="160" height="100" fill="#819db8"/></svg>'),
    options: ['세이지 그린', '더스티 블루'], hours: 6, participants: ['guest-a'], allowSuggestion: true },
  { id: 'sample-class', title: '처음 배울 취미를 골라주세요', description: '평일 저녁에 한 번씩 수업을 들을 수 있어요.',
    options: ['도예', '드로잉'], hours: 12, participants: [viewer], allowSuggestion: false },
]

// 등록 Mock에 쌓인 고민은 현재 사용자가 작성한 것으로 취급한다.
export async function findMatch(skipId?: string): Promise<MatchedDecision | null> {
  if (skipId) skipped.add(skipId)
  const candidates = [
    ...samples.map(sample => ({
      ...sample, owner: 'sample-author', participantLimit: 3,
      deadline: new Date(startedAt + sample.hours * 3600000).toISOString(),
    })),
    ...mockDecisions.map(decision => ({ ...decision, owner: viewer, participants: [] as string[] })),
  ]
  const eligible = candidates.filter(item =>
    item.owner !== viewer && !skipped.has(item.id) && !item.participants.includes(viewer)
    && item.participants.length < item.participantLimit && Date.parse(item.deadline) > Date.now()
  )
  eligible.sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline)
    || (b.participantLimit - b.participants.length) - (a.participantLimit - a.participants.length))
  const item = eligible[0]
  if (!item) return null
  const { id, title, description, options, deadline, participantLimit } = item
  return { id, title, description, options, deadline, participantLimit,
    imageUrl: 'imageUrl' in item ? item.imageUrl : undefined,
    participantCount: item.participants.length, canSuggest: item.allowSuggestion && item.participants.length === 0 }
}

