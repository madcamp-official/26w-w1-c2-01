import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { findMatch } from '../mocks/matching'
import type { MatchedDecision } from '../types/matching'

export default function MatchPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<'idle' | 'loading' | 'matched' | 'empty' | 'error'>('idle')
  const [decision, setDecision] = useState<MatchedDecision | null>(null)
  const [now, setNow] = useState(Date.now)
  const busy = useRef(false)
  const retrySkipId = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!decision || status !== 'matched') return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [decision, status])

  async function requestMatch(skipId?: string) {
    if (busy.current) return
    busy.current = true
    retrySkipId.current = skipId
    setStatus('loading')
    try {
      const next = await findMatch(skipId)
      setDecision(next)
      setNow(Date.now())
      setStatus(next ? 'matched' : 'empty')
    } catch {
      setStatus('error')
    } finally {
      busy.current = false
    }
  }

  const minutes = decision ? Math.max(0, Math.ceil((Date.parse(decision.deadline) - now) / 60000)) : 0

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <Link to="/" className="text-sm text-gray-600 underline">메인으로 돌아가기</Link>
      <h1 className="text-3xl font-bold">투표 참여</h1>
      <p className="text-sm text-gray-600">테스트용 고민으로 익명 참여를 체험해 보세요.</p>
      <Card className="space-y-5" >
        {status === 'idle' && <>
          <p>지금 참여할 수 있는 고민을 찾아보세요.</p>
          <Button onClick={() => requestMatch()}>고민 찾기</Button>
        </>}
        {status === 'loading' && <p role="status">고민을 찾고 있어요.</p>}
        {status === 'error' && <>
          <p role="alert">고민을 불러오지 못했어요.</p>
          <Button onClick={() => requestMatch(retrySkipId.current)}>다시 시도</Button>
        </>}
        {status === 'empty' && <>
          <p role="status">지금 참여할 수 있는 고민이 없어요.</p>
          <Link className="inline-block rounded-lg bg-gray-900 px-5 py-3 text-white" to="/archive">지난 고민 체험하기</Link>
        </>}
        {status === 'matched' && decision && <>
          <h2 className="break-words text-xl font-bold">{decision.title}</h2>
          <p className="whitespace-pre-wrap break-words">{decision.description}</p>
          {decision.imageUrl && <img className="max-h-72 w-full object-contain" src={decision.imageUrl} alt="고민에 첨부된 이미지" />}
          <h3 className="font-semibold">현재 선택지</h3>
          <ul className="space-y-2">{decision.options.map(option =>
            <li key={option} className="break-words rounded-lg bg-gray-50 px-4 py-3">{option}</li>
          )}</ul>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
            <span>참여 {decision.participantCount} / {decision.participantLimit}명</span>
            <span>{minutes ? `마감까지 ${Math.floor(minutes / 60)}시간 ${minutes % 60}분` : '투표 마감'}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button disabled={!minutes} onClick={() => {
              if (Date.now() >= Date.parse(decision.deadline)) { setNow(Date.now()); return }
              navigate(`/vote/${decision.id}`, { state: { canSuggest: decision.canSuggest } })
            }}>투표 참여하기</Button>
            <Button variant="secondary" onClick={() => requestMatch(decision.id)}>다른 고민 보기</Button>
          </div>
        </>}
      </Card>
    </section>
  )
}
