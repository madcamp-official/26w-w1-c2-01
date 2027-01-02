import type { Summary } from '../api/decisions'
import type { Category } from '../types/category'
import type { FinalResult, ResultView } from '../types/result'

// Example cases for the development server only. They never reach the backend.
const enabled = import.meta.env.DEV
const firstId = 900001
const hour = 3_600_000

interface Sample {
  category: Category
  title: string
  description: string
  jurySize: number
  options: [label: string, votes: number, ...reasons: string[]][]
  // Shown in 내 활동 when set. `my` is the index of the option the viewer chose.
  role?: 'owner' | 'voter'
  my?: number
  achievements?: FinalResult['achievements']
  hoursLeft?: number
  imageUrl?: string
}

// A bowl of noodles drawn from one character per pixel, used as the example photo.
const colors: Record<string, string> = { b: '#5f343c', r: '#b5483a', y: '#ffe08a', w: '#fff6dd', g: '#6c9a4b', s: '#cbb8a0' }
const bowl = ['......s...s.....', '.....s...s......', '......s...s.....', '..bbbbbbbbbbbb..', '.bywyygyywyyyyb.', 'bywyyywwyygyywyb', 'brrrrrrrrrrrrrrb', '.brrwrrwrrwrrrb.', '.brrrrrrrrrrrrb.', '..brrrrrrrrrrb..', '...bbrrrrrrbb...', '.....bbbbbb.....']
const noodles = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -2 24 16" width="480" height="320" shape-rendering="crispEdges"><path fill="#9db7c4" d="M-4-2h24v16h-24z"/><path fill="#a8745a" d="M-4 9h24v5h-24z"/>${
    bowl.flatMap((row, y) => [...row].map((dot, x) => colors[dot] ? `<path fill="${colors[dot]}" d="M${x} ${y}h1v1h-1z"/>` : '')).join('')}</svg>`)

const samples: Sample[] = [
  { category: 'FOOD', title: '비 오는 날 점심, 뭐 먹을까?', imageUrl: noodles, jurySize: 5, role: 'owner',
    description: '밖에 비가 많이 와요.\n학교 근처에서 만 원 안쪽으로 먹고 싶어요.',
    options: [['칼국수', 3, '비 오는 날엔 역시 국물이죠.', '따뜻하게 먹고 힘내세요.'], ['파전', 1, '빗소리랑 잘 어울려요.'], ['돈가스', 1]] },
  { category: 'FASHION', title: '앞머리 자를까 말까?', jurySize: 3, role: 'owner',
    description: '3년째 앞머리 없이 지냈는데 갑자기 자르고 싶어졌어요. 곱슬기가 조금 있습니다.',
    options: [['자른다', 1, '머리는 또 자라요!'], ['참는다', 2, '곱슬이면 장마철에 후회해요.', '일주일만 더 고민해 보세요.']] },
  { category: 'LEISURE', title: '종강하고 첫 여행지 추천', jurySize: 7, role: 'voter', my: 0, achievements: ['결정적 한 표'],
    description: '친구 셋이서 2박 3일로 가려고 해요. 운전할 수 있는 사람은 없습니다.',
    options: [['부산', 4, '대중교통만으로 충분해요.', '먹을 게 많아요.'], ['강릉', 3, '기차에서 내리면 바로 바다예요.'], ['제주', 0]] },
  { category: 'CAREER', title: '방학에 인턴 vs 계절학기', jurySize: 5, role: 'voter', my: 1, achievements: ['소수 의견'],
    description: '3학년이고 졸업 학점은 6학점이 모자라요. 인턴은 합격한 상태입니다.',
    options: [['인턴', 4, '합격한 기회는 잡아야죠.', '학점은 학기 중에도 채울 수 있어요.'], ['계절학기', 1, '막학기가 편해져요.']] },
  { category: 'ETC', title: '알람 몇 개 맞추는 게 좋을까?', jurySize: 3, role: 'voter', my: 0, achievements: ['만장일치'],
    description: '아침 9시 수업인데 매번 늦잠을 자요.',
    options: [['하나만, 대신 멀리 두기', 3, '일어나서 꺼야 잠이 깨요.'], ['5분 간격으로 여러 개', 0]] },
  { category: 'FOOD', title: '야식 시킬까, 그냥 잘까?', jurySize: 3,
    description: '밤 11시 반이고 저녁을 일찍 먹었어요. 내일 오전 일정은 없습니다.',
    options: [['시킨다', 1, '내일 일정도 없잖아요.'], ['그냥 잔다', 1, '자고 일어나면 잊어요.'], ['우유 한 잔', 1, '딱 중간이에요.']] },
  { category: 'FASHION', title: '졸업사진에 입을 옷', jurySize: 5,
    description: '야외 촬영이고 가운 안에 입을 옷이에요.',
    options: [['흰 셔츠', 4, '가운 색과 상관없이 깔끔해요.'], ['니트', 1, '날이 추우면 니트가 나아요.']] },
  { category: 'ETC', title: '주말 오후, 집에서 뭐 할까?', jurySize: 3,
    description: '나가기는 싫은데 하루를 그냥 보내기는 아까워요.',
    options: [['밀린 드라마 보기', 2, '쉬는 것도 계획이에요.'], ['방 청소', 0], ['베이킹', 0]] },
  { category: 'CAREER', title: '팀플 발표, 자원할까?', jurySize: 7,
    description: '발표는 떨리지만 자료 조사는 더 하기 싫어요.',
    options: [['발표를 맡는다', 5, '한 번 해보면 덜 떨려요.', '발표자가 제일 많이 배워요.'], ['자료 조사를 한다', 2]] },
  { category: 'ETC', title: '안 읽은 책 정리할까?', jurySize: 3,
    description: '책장이 꽉 찼는데 언젠가 읽을 것 같아서 못 버리겠어요.',
    options: [['중고로 판다', 0], ['한 달만 더 둔다', 0]] },
  { category: 'FOOD', title: '친구 생일 케이크 맛 고르기', jurySize: 5, role: 'owner', hoursLeft: 5,
    description: '친구 취향을 정확히 모르겠어요.', options: [['초코', 2], ['생크림', 1]] },
  { category: 'SHOPPING', title: '노트북, 지금 바꿀까?', jurySize: 3, role: 'voter', my: 0, hoursLeft: 11,
    description: '배터리가 두 시간밖에 안 가요.', options: [['바꾼다', 1], ['버틴다', 0]] },
  { category: 'SHOPPING', title: '무선 이어폰, 세일할 때 살까?', jurySize: 3,
    description: '지금 쓰는 이어폰은 한쪽이 가끔 끊겨요. 세일은 이번 주까지입니다.',
    options: [['지금 산다', 2, '끊기기 시작하면 금방 고장 나요.', '어차피 살 거면 쌀 때 사세요.'], ['고장 날 때까지 쓴다', 1]] },
  { category: 'RELATIONSHIP', title: '오랜만에 친구에게 먼저 연락할까?', jurySize: 3,
    description: '싸운 건 아닌데 1년 정도 연락이 끊겼어요. 다음 주가 친구 생일입니다.',
    options: [['생일에 맞춰 연락한다', 3, '생일만큼 좋은 핑계가 없어요.', '친구도 기다리고 있을지 몰라요.'], ['연락을 기다린다', 0]] },
]

const closed = (sample: Sample) => sample.hoursLeft === undefined
const votes = (sample: Sample) => sample.options.reduce((sum, option) => sum + option[1], 0)
const active = enabled ? samples.map((sample, index) => ({ id: firstId + index, sample })) : []
const loadedAt = Date.now()
const at = (hours: number) => new Date(loadedAt + hours * hour).toISOString()

/** Example cases are numbered separately so they cannot be mistaken for real ones. */
export function caseNumber(id: string | number) {
  const index = Number(id) - firstId
  return index >= 0 && index < active.length ? `예시 사건 ${index + 1}호` : `사건 제 ${id}호`
}

export const sampleSummaries: Summary[] = active.filter(({ sample }) => closed(sample)).map(({ id, sample }) => ({
  id, title: sample.title, category: sample.category, status: 'CLOSED',
  jurySize: sample.jurySize, voteCount: votes(sample), closesAt: at(-1), createdAt: at(-25),
}))

export const sampleActivity = active.flatMap(({ id, sample }) => sample.role ? [{
  id: String(id), title: sample.title, role: sample.role, finished: closed(sample),
  status: closed(sample) ? '완료' : '진행 중', achievements: sample.achievements,
}] : [])

export function sampleResult(id: string): ResultView | undefined {
  const sample = active.find(item => String(item.id) === id)?.sample
  if (!sample) return
  const total = votes(sample)
  if (sample.hoursLeft !== undefined) return {
    kind: 'waiting', title: sample.title, description: sample.description, imageUrl: sample.imageUrl, role: sample.role ?? 'owner', status: 'voting',
    completed: total, target: sample.jurySize, deadline: at(sample.hoursLeft), createdAt: at(sample.hoursLeft - 24),
  }
  const options = sample.options.map(([label, count, ...reasons], index) => ({ id: String(index), label, votes: count, reasons }))
  const highest = Math.max(...options.map(option => option.votes))
  const winnerOptionIds = highest ? options.filter(option => option.votes === highest).map(option => option.id) : []
  return {
    kind: 'final', title: sample.title, description: sample.description, imageUrl: sample.imageUrl,
    outcome: !total ? '유효 투표 없음' : total === 1 ? '단독 추천' : winnerOptionIds.length > 1 ? '공동 추천'
      : total < sample.jurySize ? '합의 추천' : '다수결 추천',
    winnerOptionIds, totalVotes: total, validVotes: total, options,
    myOptionId: sample.my?.toString(), achievements: sample.achievements ?? [],
  }
}
