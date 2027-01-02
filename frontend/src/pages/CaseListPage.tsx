import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { ClosedCase } from '../api/archive'
import { useAuth } from '../components/auth'
import { PixelBook } from '../components/PixelBook'
import Button from '../components/ui/Button'
import { useClosedCases } from '../components/useClosedCases'
import { categoryName } from '../types/category'

const sorts: Record<string, { label: string; compare: (a: ClosedCase, b: ClosedCase) => number }> = {
  latest: { label: '최신순', compare: (a, b) => Date.parse(b.closesAt) - Date.parse(a.closesAt) || b.id - a.id },
  oldest: { label: '오래된순', compare: (a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt) || a.id - b.id },
  votes: { label: '투표 많은 순', compare: (a, b) => b.voteCount - a.voteCount || Date.parse(b.closesAt) - Date.parse(a.closesAt) || b.id - a.id },
}
const pageSize = 10
const plain = (text: string) => text.normalize('NFC').toLowerCase().replace(/\s/g, '')

export default function CaseListPage() {
  const { open } = useAuth()
  const location = useLocation()
  const { cases, failed, retry } = useClosedCases()
  const [query, setQuery] = useSearchParams()
  // The address keeps the search for the way back; the box itself needs local
  // state, because Korean input breaks when its value arrives late.
  const [text, setText] = useState(query.get('q') ?? '')
  const requestedSort = query.get('sort') ?? ''
  const sort = Object.hasOwn(sorts, requestedSort) ? requestedSort : 'latest'
  const matches = (cases ?? []).filter(item => plain(item.title).includes(plain(text))).sort(sorts[sort].compare)
  const pages = Math.max(1, Math.ceil(matches.length / pageSize))
  const page = Math.min(pages, Math.max(1, Math.floor(Number(query.get('page'))) || 1))

  function update(changes: { q?: string; sort?: string; page?: number }) {
    const next = { q: text, sort, page: 1, ...changes }
    setQuery({
      ...(next.q && { q: next.q }),
      ...(next.sort !== 'latest' && { sort: next.sort }),
      ...(next.page > 1 && { page: String(next.page) }),
    }, { replace: true })
  }

  return <section className="pixel-book mx-auto max-w-3xl space-y-5"><PixelBook />
    <h1 className="text-3xl font-bold">사건 목록</h1>
    <div role="search" className="flex flex-col gap-4 sm:flex-row">
      <input type="search" aria-label="사건명 검색" placeholder="사건명으로 검색" className="min-w-0 flex-1 px-4 py-3" value={text}
        onChange={e => { setText(e.target.value); update({ q: e.target.value }) }} />
      <select aria-label="정렬 순서" className="px-4 py-3" value={sort} onChange={e => update({ sort: e.target.value })}>
        {Object.entries(sorts).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
    {failed === 'login' ? <Button onClick={() => open('/records')}>로그인 후 기록 보기</Button>
      : failed ? <div className="space-y-3"><p role="alert">사건 목록을 불러오지 못했어요.</p><Button onClick={retry}>다시 시도</Button></div>
      : !cases ? <p role="status">사건 목록을 불러오고 있어요.</p> : <>
      <p role="status" className="text-sm text-brown">{matches.length ? `사건 ${matches.length}건` : text.trim() ? '검색 결과가 없습니다.' : '아직 완료된 사건이 없습니다.'}</p>
      <ul>{matches.slice((page - 1) * pageSize, page * pageSize).map(item => <li key={item.id}>
        <Link className="file-entry is-compact" to={`/result/${item.id}`} state={{ from: location.pathname + location.search }}>
          <div className="min-w-0 flex-1 break-words">
            <p className="flex flex-wrap gap-x-3 text-sm"><span className="text-brown">{item.name}</span>
              <span className="font-bold text-burgundy">{categoryName(item.category)}</span></p>
            <h2 className="mt-1 text-lg font-bold">{item.title}</h2>
          </div>
          <time dateTime={item.closesAt} className="shrink-0 text-sm text-brown">{new Date(item.closesAt).toLocaleDateString('ko-KR')}</time>
        </Link></li>)}</ul>
      {pages > 1 && <nav aria-label="목록 페이지" className="flex items-center justify-center gap-4">
        <Button variant="secondary" disabled={page === 1} onClick={() => update({ page: page - 1 })}>이전</Button>
        <span aria-live="polite">{page} / {pages}</span>
        <Button variant="secondary" disabled={page === pages} onClick={() => update({ page: page + 1 })}>다음</Button>
      </nav>}
    </>}
  </section>
}
