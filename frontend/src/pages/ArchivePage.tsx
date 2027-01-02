import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router'
import { archiveCases } from '../mocks/archive'
import { useAuth } from '../components/auth'
import Button from '../components/ui/Button'

const mobile = window.matchMedia('(max-width: 767px)')
function subscribe(change: () => void) {
  mobile.addEventListener('change', change)
  return () => mobile.removeEventListener('change', change)
}
function CaseSheet({ item, now }: { item: ReturnType<typeof archiveCases>[number]; now: number }) {
  const { open } = useAuth()
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!item.image) return
    const url = URL.createObjectURL(item.image)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [item.image])
  const minutes = Math.max(0,Math.ceil((Date.parse(item.deadline)-now)/60000))
  const closed = minutes === 0 || item.participantCount >= item.participantLimit
  return <article className="case-sheet">
    <p className="text-sm text-brown">사건 제 {item.number}호 · {closed ? '마감' : '진행 중'}</p>
    <p className="mt-4 font-bold text-burgundy">{item.category}</p>
    <h2 className="mt-2 text-2xl font-bold">{item.title}</h2>
    <p className="my-4 whitespace-pre-wrap">{item.description}</p>
    {(item.image || item.imageUrl) && <img ref={image} src={item.imageUrl} className="mb-3 max-h-32 w-full object-contain" alt="안건 첨부 이미지" />}
    <ol className="case-options">{item.options.map((label,i) => <li key={i}>{label}</li>)}</ol>
    <p className="mt-auto pt-5 text-sm">{item.participantCount} / {item.participantLimit}명 참여 · {closed ? '투표 마감' : `마감까지 ${minutes}분`}</p>
    {closed ? <Link className="decision-primary mt-3 rounded p-3 text-center font-bold" to={`/archive/${item.id}`}>종료 안건 재체험</Link>
      : <Button className="mt-3" onClick={() => open('/match')}>익명 매칭으로 참여</Button>}
  </article>
}

export default function ArchivePage() {
  const { open } = useAuth()
  const [query, setQuery] = useSearchParams()
  const closedOnly = query.get('status') === 'closed'
  const [category, setCategory] = useState('전체')
  const [start, setStart] = useState(0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const size = useSyncExternalStore(subscribe, () => mobile.matches) ? 1 : 2
  const records = archiveCases()
  const filtered = records.filter(r => (category === '전체' || r.category === category) && (!closedOnly || Date.parse(r.deadline) <= now || r.participantCount >= r.participantLimit))
  const offset = Math.floor(Math.min(start, Math.max(0,filtered.length-1))/size)*size
  const categories = [...new Set(['전체','일상','음식','소비','패션','여가', ...records.map(r => r.category)])]
  return <section className="archive-room">
    <header className="mb-7 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-center">
      <div><h1 className="text-4xl font-bold">사건 기록실</h1><p className="mt-2">수첩을 넘기며 고민을 확인해 보세요.</p></div>
      
    </header>
    {closedOnly && <div className="mb-3 text-center">종료된 사건 · <button className="underline" onClick={() => {setQuery({});setStart(0)}}>전체 기록 보기</button></div>}<div className="casebook">
      <nav aria-label="사건 카테고리" className="case-index">{categories.map(name =>
        <button key={name} aria-pressed={category === name} onClick={() => {setCategory(name);setStart(0)}}>{name}</button>)}</nav>
      <div className="case-binding"><div className="case-spread" key={category+'-'+offset}>
        {filtered.slice(offset,offset+size).map(item => <CaseSheet key={item.id} item={item} now={now} />)}
        {!filtered.length && <p className="case-sheet">이 분류에 접수된 안건이 없습니다.</p>}
        {size===2 && filtered.slice(offset,offset+size).length<2 && <div className="case-sheet" aria-hidden="true" />}
      </div></div>
    </div>
    <nav aria-label="수첩 페이지" className="mt-6 flex items-center justify-center gap-4">
      <Button variant="secondary" disabled={!offset} onClick={() => setStart(offset-size)}>이전</Button>
      <span aria-live="polite">{filtered.length ? `${offset+1}–${Math.min(offset+size,filtered.length)} / ${filtered.length}` : '0 / 0'}</span>
      <Button variant="secondary" disabled={offset+size>=filtered.length} onClick={() => setStart(offset+size)}>다음</Button>
    </nav>
    <footer className="archive-actions"><small>Mock 테스트 기록</small><Button onClick={() => open('/create')}>내 고민 접수하기</Button></footer>
  </section>
}
