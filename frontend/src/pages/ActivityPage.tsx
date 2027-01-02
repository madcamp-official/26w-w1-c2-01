import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Button from '../components/ui/Button'
import CaseReference from '../components/CaseReference'
import ParticipationMarks from '../components/ParticipationMarks'
import Card from '../components/ui/Card'
import { readMyActivity, type ActivityResponse } from '../mocks/activity'

const dates = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })
const tabs = { owner: '내가 접수한 고민', voter: '내가 참여한 안건', proposer: '내가 제안한 선택지' } as const

export default function ActivityPage() {
  const [data, setData] = useState<ActivityResponse>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [role, setRole] = useState<keyof typeof tabs>('owner')
  const [filter, setFilter] = useState('전체')
  useEffect(() => {
    let active = true
    readMyActivity().then(value => { if (active) setData(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [attempt])
  const items = data?.kind === 'list' ? data.items : []
  const history = items.filter(item => item.role === role)
  const visible = history.filter(item => filter === '전체' || item.finished === (filter === '완료'))
  return <section className="activity-file mx-auto max-w-3xl space-y-5">
    <h1 className="text-3xl font-bold">내 사건 기록</h1>
    <p className="text-sm text-gray-600">Mock 테스트 기록 · 새로고침하면 직접 추가한 기록이 초기화됩니다.</p>
    {failed ? <Card><p role="alert">활동 기록을 불러오지 못했어요.</p>
      <Button onClick={() => { setFailed(false); setAttempt(n => n+1) }}>다시 시도</Button></Card>
      : !data ? <p role="status">활동 기록을 불러오고 있어요.</p>
      : data.kind === 'login' ? <Link to="/login" className="underline">로그인하고 내 활동 확인하기</Link> : <>
      <p className="file-totals">접수 {items.filter(i => i.role === 'owner').length}건 · 투표 {items.filter(i => i.role === 'voter').length}건 · 제안 채택 {items.filter(i => i.role === 'proposer' && i.achievements?.includes('제안 채택')).length}건</p>
      <div role="group" aria-label="활동 종류" className="file-index">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
          <Button key={key} aria-pressed={role === key} variant={role === key ? 'primary' : 'secondary'}
            onClick={() => { setRole(key); setFilter('전체') }}>{tabs[key]}</Button>)}
      </div>
      <div role="group" aria-label="활동 상태" className="flex flex-wrap gap-2">
        {['전체','진행 중','완료'].map(name => <Button key={name} aria-pressed={name === filter}
          variant={name === filter ? 'primary' : 'secondary'} onClick={() => setFilter(name)}>{name}</Button>)}
      </div>
      {history.length === 0 ? <Card><p>아직 {tabs[role]} 기록이 없어요.</p>
        <Link className="underline" to={role === 'owner' ? '/create' : '/match'}>{role === 'owner' ? '고민 등록하기' : '투표 참여하기'}</Link></Card>
        : visible.length === 0 ? <Card>선택한 상태에 해당하는 기록이 없어요.</Card>
        : visible.map(item => <article key={item.id} className="file-entry space-y-2 break-words">
          <CaseReference id={item.id} status={item.status === '완료' ? '판정 완료' : item.status} />
          <h2 className="text-lg font-bold">{item.title}</h2>
          <p className="text-sm text-gray-600">{role === 'owner' ? '등록' : '참여'} · <time dateTime={item.at}>{dates.format(new Date(item.at))}</time></p>
          {(!item.finished || role === 'owner') && <p>투표 완료 {item.count}{item.target ? ' / ' + item.target : ''}명</p>}
          {item.proposal && <p>내 제안 · {item.proposal} ({item.accepted === undefined ? '판정 대기' : item.accepted ? '채택' : '미채택'})</p>}
          {item.choice && <p>내 선택 · {item.choice}</p>}
          {!!item.winners?.length && <p>최종 추천 · {item.winners.join(' · ')}</p>}
          {!!item.achievements?.length && <ParticipationMarks values={item.achievements} />}
          <Link className="inline-block py-2 font-semibold underline" to={`/result/${item.id}`}>{item.finished ? '결과 확인' : '진행 상황 확인'}</Link>
        </article>)}
    </>}
  </section>
}
