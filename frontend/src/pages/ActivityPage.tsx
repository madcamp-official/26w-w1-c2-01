import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Button from '../components/ui/Button'
import { PixelBook } from '../components/PixelBook'
import CaseReference from '../components/CaseReference'
import ParticipationMarks from '../components/ParticipationMarks'
import Card from '../components/ui/Card'
import { readCase } from '../api/decisions'
import { readMyActivity, type ActivityResponse } from '../api/results'

function CasePhoto({ id }: { id: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let active = true
    readCase(Number(id)).then(detail => { if (active) setUrl(detail.imageUrl) }).catch(() => {})
    return () => { active = false }
  }, [id])
  return url ? <img className="case-thumb" src={url} alt="" loading="lazy" /> : null
}

const tabs = { owner: '내가 접수한 고민', voter: '내가 참여한 안건' } as const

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
  return <section className="pixel-book mx-auto max-w-3xl space-y-5"><PixelBook />
    <h1 className="text-3xl font-bold">내 사건 기록</h1>

    {failed ? <Card><p role="alert">활동 기록을 불러오지 못했어요.</p>
      <Button onClick={() => { setFailed(false); setAttempt(n => n+1) }}>다시 시도</Button></Card>
      : !data ? <p role="status">활동 기록을 불러오고 있어요.</p>
      : data.kind === 'login' ? <Link to="/login" className="underline">로그인하고 내 활동 확인하기</Link> : <>
      <div role="group" aria-label="활동 종류" className="file-index">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
          <Button key={key} aria-pressed={role === key} variant={role === key ? 'primary' : 'secondary'}
            onClick={() => { setRole(key); setFilter('전체') }}>{tabs[key]}</Button>)}
      </div>
      <div role="group" aria-label="활동 상태" className="flex flex-wrap gap-3">
        {['전체','진행 중','완료'].map(name => <Button key={name} aria-pressed={name === filter}
          variant={name === filter ? 'primary' : 'secondary'} onClick={() => setFilter(name)}>{name}</Button>)}
      </div>
      {history.length === 0 ? <Card><p>아직 {tabs[role]} 기록이 없어요.</p>
        <Link className="underline" to={role === 'owner' ? '/create' : '/match'}>{role === 'owner' ? '고민 등록하기' : '투표 참여하기'}</Link></Card>
        : visible.length === 0 ? <Card>선택한 상태에 해당하는 기록이 없어요.</Card>
        : visible.map(item => <Link key={item.id} className="file-entry" to={`/result/${item.id}`}>
          <CasePhoto id={item.id} />
          <div className="min-w-0 flex-1 space-y-2 break-words">
            <CaseReference id={item.id} status={item.finished ? undefined : item.status} />
            <h2 className="text-lg font-bold">{item.title}</h2>
            {!!item.achievements?.length && <ParticipationMarks values={item.achievements} />}
          </div>
          {item.finished && <span className="verdict-stamp"><span>판정</span> <span>완료</span></span>}
        </Link>)}
    </>}
  </section>
}
