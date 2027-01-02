import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router'
import { list } from '../api/client'
import type { Summary } from '../api/decisions'
import { useAuth } from '../components/auth'
import Button from '../components/ui/Button'

const mobile = window.matchMedia('(max-width: 767px)')
function subscribe(change: () => void) {
  mobile.addEventListener('change', change)
  return () => mobile.removeEventListener('change', change)
}
const filters = { 전체: '', '투표 중': 'VOTING', 종료: 'CLOSED' } as const

function CaseSheet({ item, now }: { item: Summary; now: number }) {
  const minutes = Math.max(0, Math.ceil((Date.parse(item.closesAt)-now)/60000))
  const closed = !minutes || item.status === 'CLOSED'
  return <article className="case-sheet">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <p className="text-sm text-brown">사건 제 {item.id}호</p>
      <p className="mt-4 font-bold text-burgundy">{closed ? '마감' : '투표 중'}</p>
      <h2 className="mt-2 text-2xl font-bold">{item.title}</h2>
      <p className="my-4">{closed ? '작성자와 투표자만 결과를 확인할 수 있습니다.' : '배심원으로 배정된 후 상세 내용과 선택지를 확인할 수 있습니다.'}</p>
    </div>
    <p className="pt-5 text-sm">{item.voteCount} / {item.jurySize}명 참여 · {closed ? '투표 마감' : `마감까지 ${minutes}분`}</p>
    <Link className="decision-primary mt-3 rounded p-3 text-center font-bold" to={closed ? '/result/'+item.id : '/match'}>
      {closed ? '판정 결과 확인' : '익명 매칭으로 참여'}
    </Link>
  </article>
}

export default function ArchivePage() {
  const { open, session } = useAuth()
  const [query, setQuery] = useSearchParams()
  const category = query.get('status')?.toUpperCase() || ''
  const [start, setStart] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [records, setRecords] = useState<Summary[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (session !== 'member') return
    let active = true
    list<Summary>('decisions').then(rows => { if (active) setRecords(rows) })
      .catch(() => { if (active) setFailed(true) })
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => { active = false; window.clearInterval(timer) }
  }, [session, attempt])
  const size = useSyncExternalStore(subscribe, () => mobile.matches) ? 1 : 2
  const filtered = (records ?? []).filter(r => !category || (Date.parse(r.closesAt)<=now ? 'CLOSED' : r.status) === category)
  const offset = Math.floor(Math.min(start, Math.max(0,filtered.length-1))/size)*size
  const page = filtered.slice(offset,offset+size)
  return <section className="archive-room">
    <div className="casebook">
      <nav aria-label="사건 상태" className="case-index">{Object.entries(filters).map(([name,value]) =>
        <button key={name} aria-pressed={category === value} onClick={() => {setQuery(value ? {status:value.toLowerCase()} : {});setStart(0)}}>{name}</button>)}</nav>
      <div className="case-binding"><div className="case-spread" key={category+'-'+offset}>
        {page.map(item => <CaseSheet key={item.id} item={item} now={now} />)}
        {!page.length && <div className="case-sheet">
          {session==='guest' ? <Button onClick={()=>open('/archive')}>로그인 후 기록 보기</Button>
            : failed || session==='unavailable' ? <Button onClick={()=>{setFailed(false);setAttempt(n=>n+1);if(session==='unavailable') open('/archive')}}>조회 실패 · 다시 시도</Button>
            : !records ? '기록을 불러오는 중…' : '해당하는 사건이 없습니다.'}
        </div>}
        {size===2 && page.length<2 && <div className="case-sheet" aria-hidden="true" />}
      </div></div>
    </div>
    <footer className="archive-actions">
      <nav aria-label="수첩 페이지" className="flex items-center gap-2 sm:gap-4">
        <Button variant="secondary" disabled={!offset} onClick={() => setStart(offset-size)}>이전</Button>
        <span aria-live="polite">{filtered.length ? `${offset+1}–${Math.min(offset+size,filtered.length)} / ${filtered.length}` : '0 / 0'}</span>
        <Button variant="secondary" disabled={offset+size>=filtered.length} onClick={() => setStart(offset+size)}>다음</Button>
      </nav>
      <Button onClick={() => open('/create')}>고민 접수</Button>
    </footer>
  </section>
}
