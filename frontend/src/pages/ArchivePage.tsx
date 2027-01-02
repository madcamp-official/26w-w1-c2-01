import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ApiError, list } from '../api/client'
import { readCase, type Summary } from '../api/decisions'
import { PageTurn, PixelBook } from '../components/PixelBook'
import { canTurnPages } from '../utils/pixelBook'
import { useAuth } from '../components/auth'
import { caseNumber, sampleSummaries } from '../mocks/samples'
import { categories, categoryName } from '../types/category'
import Button from '../components/ui/Button'

const mobile = window.matchMedia('(max-width: 767px)')
function subscribe(change: () => void) {
  mobile.addEventListener('change', change)
  return () => mobile.removeEventListener('change', change)
}
const filters = [['', '전체'], ...Object.entries(categories)]

type Detail = Awaited<ReturnType<typeof readCase>> | 'failed'

function CaseSheet({ item, detail }: { item?: Summary; detail?: Detail }) {
  if (!item) return <div className="case-sheet" aria-hidden="true" />
  return <article className="case-sheet">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <p className="text-sm text-brown">{caseNumber(item.id)}</p>
      <p className="mt-4 font-bold text-burgundy">{categoryName(item.category)}</p>
      <h2 className="mt-2 text-2xl font-bold">{item.title}</h2>
      {!detail ? <p className="mt-4 text-sm text-brown">상세 내용을 불러오는 중…</p>
        : detail === 'failed' ? <p className="mt-4 text-sm text-brown">상세 내용을 불러오지 못했어요.</p> : <>
        {detail.imageUrl && <img className="case-photo" src={detail.imageUrl} alt="고민에 첨부된 사진" />}
        <p className="mt-4 whitespace-pre-wrap">{detail.description}</p>
      </>}
    </div>
    <p className="pt-5 text-sm">배심원 {item.voteCount} / {item.jurySize}명 참여</p>
    <Link className="decision-primary mt-3 rounded p-3 text-center font-bold" to={'/result/'+item.id}>
      판정 결과 확인
    </Link>
  </article>
}

export default function ArchivePage() {
  const { open, session } = useAuth()
  const [query, setQuery] = useSearchParams()
  const category = query.get('category')?.toUpperCase() || ''
  const [start, setStart] = useState(0)
  const [records, setRecords] = useState<Summary[]>()
  const [failed, setFailed] = useState<'login' | 'error'>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (session === 'checking') return
    let active = true
    list<Summary>('decisions', '&status=CLOSED').then(rows => { if (active) { setRecords([...rows, ...sampleSummaries]); setFailed(undefined) } })
      .catch(e => { if (active) setFailed(e instanceof ApiError && e.status === 401 ? 'login' : 'error') })
    return () => { active = false }
  }, [session, attempt])
  const size = useSyncExternalStore(subscribe, () => mobile.matches) ? 1 : 2
  const filtered = (records ?? []).filter(r => !category || r.category === category)
  const offset = Math.floor(Math.min(start, Math.max(0,filtered.length-1))/size)*size
  const page = filtered.slice(offset,offset+size)
  // Load the visible pages and their neighbours, so a turned page already has its content.
  const [details, setDetails] = useState<Record<number, Detail>>({})
  const requested = useRef(new Set<number>())
  const nearby = filtered.slice(Math.max(0, offset - size), offset + 2 * size).map(r => r.id).join()
  useEffect(() => {
    for (const id of nearby.split(',').filter(Boolean).map(Number)) {
      if (requested.current.has(id)) continue
      requested.current.add(id)
      readCase(id).catch(() => { requested.current.delete(id); return 'failed' as const })
        .then(detail => setDetails(all => ({ ...all, [id]: detail })))
    }
  }, [nearby])
  const sheet = (item?: Summary) => <CaseSheet key={item?.id ?? 'blank'} item={item} detail={item && details[item.id]} />
  const [turn, setTurn] = useState<{ page: Summary[]; back: boolean }>()
  function turnTo(back: boolean, change: () => void) {
    if (turn) return
    if (canTurnPages() && page.length) setTurn({ page, back })
    change()
  }
  // While a page is in the air, the side it will cover keeps the previous case.
  const shown = !turn ? page
    : size === 1 ? (turn.back ? turn.page : page)
    : turn.back ? [page[0], turn.page[1]] : [turn.page[0], page[1]]
  return <section className="archive-room">
    <div className="casebook">
      <nav aria-label="사건 카테고리" className="case-index">{filters.map(([value,name]) =>
        <button key={value} aria-pressed={category === value} disabled={!!turn} onClick={() => { if (value !== category) turnTo(filters.findIndex(f => f[0] === value) < filters.findIndex(f => f[0] === category), () => {setQuery(value ? {category:value.toLowerCase()} : {});setStart(0)}) }}>{name}</button>)}</nav>
      <div className="pixel-book" inert={!!turn}><PixelBook spread={size===2} /><div className="case-spread">
        {shown.map((item, i) => <Fragment key={i}>{sheet(item)}</Fragment>)}
        {!shown.length && <div className="case-sheet">
          {failed==='login' ? <Button onClick={()=>open('/archive')}>로그인 후 기록 보기</Button>
            : failed ? <Button onClick={()=>{setFailed(undefined);setAttempt(n=>n+1)}}>조회 실패 · 다시 시도</Button>
            : !records ? '기록을 불러오는 중…' : '해당하는 사건이 없습니다.'}
        </div>}
        {size===2 && shown.length<2 && <div className="case-sheet" aria-hidden="true" />}
      </div>
        {turn && <PageTurn spread={size===2} back={turn.back}
          front={sheet(size === 1 ? (turn.back ? page : turn.page)[0] : turn.page[turn.back ? 0 : 1])}
          behind={size === 2 && sheet(page[turn.back ? 1 : 0])} onDone={() => setTurn(undefined)} />}
      </div>
    </div>
    <footer className="archive-actions">
      <nav aria-label="수첩 페이지" className="flex items-center gap-2 sm:gap-4">
        <Button variant="secondary" disabled={!offset || !!turn} onClick={() => turnTo(true, () => setStart(offset-size))}>이전</Button>
        <span aria-live="polite">{filtered.length ? `${offset+1}–${Math.min(offset+size,filtered.length)} / ${filtered.length}` : '0 / 0'}</span>
        <Button variant="secondary" disabled={offset+size>=filtered.length || !!turn} onClick={() => turnTo(false, () => setStart(offset+size))}>다음</Button>
      </nav>
      <Button onClick={() => open('/create')}>고민 접수</Button>
    </footer>
  </section>
}
