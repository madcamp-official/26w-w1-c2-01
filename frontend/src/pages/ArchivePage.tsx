import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ApiError, list } from '../api/client'
import { readCase, type Summary } from '../api/decisions'
import { PageTurn, PixelBook } from '../components/PixelBook'
import { canTurnPages } from '../utils/pixelBook'
import { useAuth } from '../components/auth'
import { caseNumber, sampleSummaries } from '../mocks/samples'
import { categories, categoryName, unsupportedCategories } from '../types/category'
import Button from '../components/ui/Button'

const mobile = window.matchMedia('(max-width: 767px)')
function subscribe(change: () => void) {
  mobile.addEventListener('change', change)
  return () => mobile.removeEventListener('change', change)
}
const filters = [['', '전체'], ...Object.entries(categories)]

/** Closed cases of one category, or of all when it is empty. */
async function readCategory(category: string) {
  // The backend answers 400 for categories it does not know yet.
  const rows = unsupportedCategories.has(category) ? []
    : await list<Summary>('decisions', '&status=CLOSED' + (category && '&category=' + category))
  return [...rows, ...sampleSummaries.filter(row => !category || row.category === category)]
}

type Detail = Awaited<ReturnType<typeof readCase>> | 'failed'

function CaseSheet({ item, detail }: { item?: Summary; detail?: Detail }) {
  if (!item) return <div className="case-sheet" aria-hidden="true" />
  return <article className="case-sheet">
    <header>
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap gap-x-3 pt-1 text-sm"><span className="text-brown">{caseNumber(item.id)}</span>
          <span className="font-bold text-burgundy">{categoryName(item.category)}</span></p>
        <Link className="decision-primary shrink-0 px-3 py-1.5 text-sm font-bold" to={'/result/'+item.id}>판정 결과 확인</Link>
      </div>
      <h2 className="mt-4 text-2xl font-bold">{item.title}</h2>
    </header>
    <div className="case-body">
      {!detail ? <p className="text-sm text-brown">상세 내용을 불러오는 중…</p>
        : detail === 'failed' ? <p className="text-sm text-brown">상세 내용을 불러오지 못했어요.</p> : <>
        {detail.imageUrl && <img className="case-photo" src={detail.imageUrl} alt="고민에 첨부된 사진" />}
        <p className="whitespace-pre-wrap">{detail.description}</p>
      </>}
    </div>
    <p className="pt-4 text-sm">배심원 {item.voteCount} / {item.jurySize}명 참여</p>
  </article>
}

export default function ArchivePage() {
  const { open, session } = useAuth()
  const [query, setQuery] = useSearchParams()
  const submitted: number | undefined = useLocation().state?.submitted
  const requestedCategory = query.get('category')?.toUpperCase() ?? ''
  const category = Object.hasOwn(categories, requestedCategory) ? requestedCategory : ''
  const [start, setStart] = useState(0)
  const [records, setRecords] = useState<Record<string, Summary[]>>({})
  const [failed, setFailed] = useState<'login' | 'error'>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (session === 'checking' || records[category]) return
    let active = true
    readCategory(category).then(rows => { if (active) { setRecords(all => ({ ...all, [category]: rows })); setFailed(undefined) } })
      .catch(e => { if (active) setFailed(e instanceof ApiError && e.status === 401 ? 'login' : 'error') })
    return () => { active = false }
  }, [session, attempt, category, records])
  const size = useSyncExternalStore(subscribe, () => mobile.matches) ? 1 : 2
  const filtered = records[category] ?? []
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
  const [choosing, setChoosing] = useState(false)
  async function choose(value: string) {
    if (value === category || choosing) return
    // Load the category first, so the turning page already shows its cases.
    if (!records[value]) {
      setChoosing(true)
      try {
        const rows = await readCategory(value)
        setRecords(all => ({ ...all, [value]: rows }))
      } catch { /* The page reports the failure after switching. */ }
      setChoosing(false)
    }
    const position = (name: string) => filters.findIndex(filter => filter[0] === name)
    setFailed(undefined)
    turnTo(position(value) < position(category), () => { setQuery(value ? { category: value.toLowerCase() } : {}); setStart(0) })
  }
  // While a page is in the air, the side it will cover keeps the previous case.
  const shown = !turn ? page
    : size === 1 ? (turn.back ? turn.page : page)
    : turn.back ? [page[0], turn.page[1]] : [turn.page[0], page[1]]
  return <section className="archive-room">
    {submitted && <p role="status" className="intake-notice">사건 제 {submitted}호로 접수되었습니다. 판정이 완료되면 이곳에 기록됩니다. <Link className="underline" to={'/result/'+submitted}>진행 상황 보기</Link></p>}
    <div className="casebook">
      <nav aria-label="사건 카테고리" className="case-index">{filters.map(([value,name]) =>
        <button key={value} aria-pressed={category === value} disabled={!!turn || choosing} onClick={() => choose(value)}>{name}</button>)}</nav>
      <div className="pixel-book" inert={!!turn}><PixelBook spread={size===2} /><div className="case-spread">
        {shown.map((item, i) => <Fragment key={i}>{sheet(item)}</Fragment>)}
        {!shown.length && <div className="case-sheet">
          {failed==='login' ? <Button onClick={()=>open('/archive')}>로그인 후 기록 보기</Button>
            : failed ? <Button onClick={()=>{setFailed(undefined);setAttempt(n=>n+1)}}>조회 실패 · 다시 시도</Button>
            : !records[category] ? '기록을 불러오는 중…' : '해당하는 사건이 없습니다.'}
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
        <Button variant="secondary" disabled={!offset || !!turn || choosing} onClick={() => turnTo(true, () => setStart(offset-size))}>이전</Button>
        <span aria-live="polite">{filtered.length ? `${offset+1}–${Math.min(offset+size,filtered.length)} / ${filtered.length}` : '0 / 0'}</span>
        <Button variant="secondary" disabled={offset+size>=filtered.length || !!turn || choosing} onClick={() => turnTo(false, () => setStart(offset+size))}>다음</Button>
      </nav>
      <Button onClick={() => open('/create')}>고민 접수</Button>
    </footer>
  </section>
}
