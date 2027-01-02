import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Button from '../components/ui/Button'
import LogoutButton from '../components/LogoutButton'
import { PixelBook } from '../components/PixelBook'
import DeleteCaseButton from '../components/DeleteCaseButton'
import CaseReference from '../components/CaseReference'
import Card from '../components/ui/Card'
import { sampleName } from '../mocks/samples'
import { readMyActivity, type ActivityResponse } from '../api/results'

const tabs = { owner: '내가 접수한 고민', voter: '내가 참여한 안건' } as const

export default function ProfilePage() {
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
    <header className="flex flex-wrap items-start justify-between gap-4 border-b-3 border-dashed border-brown pb-5">
      <h1 className="text-3xl font-bold">프로필</h1>
      <LogoutButton />
    </header>
    <h2 className="text-2xl font-bold">내 활동</h2>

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
        : visible.map(item => <div key={item.id} className="file-entry"><Link className="flex min-w-0 flex-1 items-center gap-4" to={`/result/${item.id}`}>
          <div className="min-w-0 flex-1 space-y-2 break-words">
            <CaseReference name={item.name} status={item.finished ? undefined : item.status} />
            <h3 className="text-lg font-bold">{item.title}</h3>
          </div>
          {item.finished && <span className="verdict-stamp"><span>판정</span> <span>완료</span></span>}
        </Link>
          {/* Example cases exist only on this screen, so there is nothing to delete. */}
          {role === 'owner' && !sampleName(item.id) && <DeleteCaseButton id={item.id} title={item.title}
            onDeleted={() => setData({ kind: 'list', items: items.filter(other => other !== item) })} />}
        </div>)}
    </>}
  </section>
}
