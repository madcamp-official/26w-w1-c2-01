import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { ClosedCase } from '../api/archive'
import { readCase } from '../api/decisions'
import { PageTurn, PixelBook } from '../components/PixelBook'
import { canTurnPages } from '../utils/pixelBook'
import { useAuth } from '../components/auth'
import { useClosedCases } from '../components/useClosedCases'
import { categories, categoryName } from '../types/category'
import Button from '../components/ui/Button'

const mobile = window.matchMedia('(max-width: 767px)')
function subscribe(change: () => void) {
  mobile.addEventListener('change', change)
  return () => mobile.removeEventListener('change', change)
}
const filters = [['', '전체'], ...Object.entries(categories)]

// Each case keeps one random place until the page is reloaded, so coming back from
// a verdict does not reshuffle the notebook.
const places = new Map<number, number>()
function place(id: number) {
  if (!places.has(id)) places.set(id, Math.random())
  return places.get(id)!
}

type Detail = Awaited<ReturnType<typeof readCase>> | 'failed'

function CaseSheet({ item, detail }: { item?: ClosedCase; detail?: Detail }) {
  if (!item) return <div className="case-sheet" aria-hidden="true" />
  return <article className="case-sheet">
    <header>
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap gap-x-3 pt-1 text-sm"><span className="text-brown">{item.name}</span>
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
  </article>
}

function Arrow({ back = false }: { back?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 11 10" width="44" height="40" shapeRendering="crispEdges" fill="currentColor" className={back ? '-scale-x-100' : ''}>
    <path d="M0 4h6v-3h2v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-2v-3h-6z" />
  </svg>
}

export default function ArchivePage() {
  const { open } = useAuth()
  const [query, setQuery] = useSearchParams()
  const submitted: number | undefined = useLocation().state?.submitted
  const requestedCategory = query.get('category')?.toUpperCase() ?? ''
  const category = Object.hasOwn(categories, requestedCategory) ? requestedCategory : ''
  const [start, setStart] = useState(0)
  const { cases, failed, retry } = useClosedCases()
  const filtered = useMemo(() => (cases ?? []).filter(item => !category || item.category === category)
    .sort((a, b) => place(a.id) - place(b.id)), [cases, category])
  const size = useSyncExternalStore(subscribe, () => mobile.matches) ? 1 : 2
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
  const sheet = (item?: ClosedCase) => <CaseSheet key={item?.id ?? 'blank'} item={item} detail={item && details[item.id]} />
  const [turn, setTurn] = useState<{ page: ClosedCase[]; back: boolean }>()
  function turnTo(back: boolean, change: () => void) {
    if (turn) return
    if (canTurnPages() && page.length) setTurn({ page, back })
    change()
  }
  function choose(value: string) {
    if (value === category) return
    const position = (name: string) => filters.findIndex(filter => filter[0] === name)
    turnTo(position(value) < position(category), () => { setQuery(value ? { category: value.toLowerCase() } : {}); setStart(0) })
  }
  // While a page is in the air, the side it will cover keeps the previous case.
  const shown = !turn ? page
    : size === 1 ? (turn.back ? turn.page : page)
    : turn.back ? [page[0], turn.page[1]] : [turn.page[0], page[1]]
  return <section className="archive-room">
    <div className="mb-5 flex justify-end"><Button className="text-xl font-bold!" onClick={() => open('/create')}>고민 접수</Button></div>
    {submitted && <p role="status" className="intake-notice">고민이 접수되었습니다(접수번호 {submitted}). 판정이 완료되면 이곳에 기록됩니다. <Link className="underline" to={'/result/'+submitted}>진행 상황 보기</Link></p>}
    <div className="casebook">
      <nav aria-label="사건 카테고리" className="case-index">{filters.map(([value,name]) =>
        <button key={value} aria-pressed={category === value} disabled={!!turn} onClick={() => choose(value)}>{name}</button>)}</nav>
      <div className="pixel-book"><PixelBook spread={size===2} /><div className="case-spread" inert={!!turn}>
        {shown.map((item, i) => <Fragment key={i}>{sheet(item)}</Fragment>)}
        {!shown.length && <div className="case-sheet">
          {failed==='login' ? <Button onClick={()=>open('/archive')}>로그인 후 기록 보기</Button>
            : failed ? <Button onClick={retry}>조회 실패 · 다시 시도</Button>
            : !cases ? '기록을 불러오는 중…' : '해당하는 사건이 없습니다.'}
        </div>}
        {size===2 && shown.length<2 && <div className="case-sheet" aria-hidden="true" />}
      </div>
        <nav aria-label="수첩 페이지" className="page-arrows">
          <button type="button" aria-label="이전 페이지" disabled={!offset} onClick={() => turnTo(true, () => setStart(offset-size))}><Arrow back /></button>
          <span aria-live="polite" className="sr-only">{filtered.length ? `${offset+1}–${Math.min(offset+size,filtered.length)} / ${filtered.length}` : '0 / 0'}</span>
          <button type="button" aria-label="다음 페이지" disabled={offset+size>=filtered.length} onClick={() => turnTo(false, () => setStart(offset+size))}><Arrow /></button>
        </nav>
        {turn && <PageTurn spread={size===2} back={turn.back}
          front={sheet(size === 1 ? (turn.back ? page : turn.page)[0] : turn.page[turn.back ? 0 : 1])}
          behind={size === 2 && sheet(page[turn.back ? 1 : 0])} onDone={() => setTurn(undefined)} />}
      </div>
    </div>
  </section>
}
