import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { readResult } from '../mocks/results'
import type { FinalResult, ResultView, WaitingResult } from '../types/result'

function Waiting({ data }: { data: WaitingResult }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const minutes = Math.max(0, Math.ceil((Date.parse(data.deadline) - now) / 60000))
  const percent = Math.min(100, Math.round(100 * data.completed / data.target))
  return <div className="space-y-4">
    <h2 className="break-words text-xl font-bold">{data.title}</h2>
    <p>{data.role === 'owner' ? '내가 등록한 고민' : '내가 투표한 고민'} · {data.status === 'extra' ? '동점으로 추가 참여자 배정 대기 중' : '결과 확정 대기 중'}</p>
    <p>투표 완료 {data.completed} / {data.target}명 ({percent}%)</p>
    <progress aria-label="투표 진행률" className="w-full accent-gray-800" value={percent} max={100} />
    <p>{minutes ? `마감까지 ${minutes}분` : '마감 시간이 지났습니다. 결과 확정을 기다리고 있어요.'}</p>
    <p className="text-sm text-gray-600">이 페이지를 떠나도 투표는 계속됩니다. 결과 확정 알림은 추후 연동 예정입니다.</p>
  </div>
}

function Final({ data }: { data: FinalResult }) {
  const winners = data.options.filter(o => data.winnerOptionIds.includes(o.id))
  const myOption = data.options.find(o => o.id === data.myOptionId)
  return <div className="space-y-6 break-words">
    <header>
      <p className="text-sm font-semibold text-teal-800">{data.outcome}</p>
      <h2 className="mt-1 text-3xl font-bold">{winners.map(o => o.label).join(' · ') || '추천 결과가 없습니다'}</h2>
    </header>
    <div><h3 className="font-bold">{data.title}</h3><p>{data.description}</p></div>
    {data.imageUrl && <img src={data.imageUrl} alt="고민 첨부 이미지" className="max-h-72 w-full object-contain" />}
    <section className="space-y-4">
      <h3 className="font-bold">전체 투표 {data.totalVotes}명 · 유효 {data.validVotes}표</h3>
      {data.options.map(o => {
        const percent = data.validVotes ? Math.round(1000 * o.votes / data.validVotes) / 10 : 0
        return <div key={o.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <span>{o.label}{o.suggested && ' (제안 선택지)'}{data.winnerOptionIds.includes(o.id) && ' · 최종 추천'}</span>
            <span>{o.votes}표 · {percent}%</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded bg-gray-100"><div className="h-full bg-gray-700" style={{width: percent + '%'}} /></div>
        </div>
      })}
    </section>
    {myOption && <p>내가 선택한 항목 · {myOption.label}</p>}
    {data.achievements.length > 0 && <p>나의 참여 성과 · {data.achievements.join(' · ')}</p>}
    {data.reasons.length > 0 && <section><h3 className="font-bold">익명 추천 이유</h3><ul>{data.reasons.map((reason,i) => <li key={i}>{reason}</li>)}</ul></section>}
  </div>
}

function ResultContent({ id }: { id: string }) {
  const [data, setData] = useState<ResultView>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [request, setRequest] = useState(0)
  useEffect(() => {
    let active = true
    readResult(id).then(result => { if (active) setData(result) })
      .catch(() => { if (active) setError(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, request])
  return <section className="mx-auto max-w-2xl space-y-5">
    <h1 className="text-3xl font-bold">투표 결과</h1>
    <p className="text-sm text-gray-600">Mock 테스트 화면</p>
    <Card className="space-y-4">
      {loading && <p role="status">결과를 조회하고 있어요.</p>}
      {error && <p role="alert">결과를 불러오지 못했어요.</p>}
      {data?.kind === 'waiting' && <Waiting data={data} />}
      {data?.kind === 'final' && <Final data={data} />}
      {data?.kind === 'missing' && <p>존재하지 않는 고민입니다.</p>}
      {data?.kind === 'denied' && <p>고민 등록자 또는 투표 참여자만 확인할 수 있어요.</p>}
      {data?.kind === 'login' && <Link to="/login" className="underline">로그인 후 확인하기</Link>}
      {(error || data?.kind === 'waiting') && <Button variant="secondary" disabled={loading} onClick={() => {
        setError(false); setLoading(true); setRequest(n => n+1)
      }}>{error ? '다시 시도' : '상태 새로고침'}</Button>}
    </Card>
    <nav className="flex flex-wrap gap-4">
      <Link className="rounded-lg bg-gray-900 px-5 py-3 text-white" to="/match">다른 고민 참여하기</Link>
      <Link className="rounded-lg border border-gray-300 px-5 py-3" to="/">메인페이지 이동</Link>
    </nav>
  </section>
}

export default function ResultPage() {
  const { id = '' } = useParams()
  return <ResultContent key={id} id={id} />
}
