import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { PixelBook } from '../components/PixelBook'
import TimeBar from '../components/TimeBar'
import ShareButton from '../components/ShareButton'
import CaseReference from '../components/CaseReference'
import ParticipationMarks from '../components/ParticipationMarks'
import { useAuth } from '../components/auth'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { categoryName } from '../types/category'
import { readResult } from '../api/results'
import type { FinalResult, ResultView, WaitingResult } from '../types/result'

function Waiting({ data }: { data: WaitingResult }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const deadline = Date.parse(data.deadline)
  return <div className="space-y-4">
    <h2 className="break-words text-xl font-bold">{data.title}</h2>
    <p>{data.role === 'owner' ? '내가 등록한 고민' : '내가 투표한 고민'} · {data.status === 'extra' ? '동점으로 추가 참여자 배정 대기 중' : '결과 확정 대기 중'}</p>
    <p>투표 완료 {data.completed} / {data.target}명</p>
    <TimeBar label="투표 마감" start={data.createdAt ? Date.parse(data.createdAt) : deadline - 86_400_000} end={deadline} now={now} />
    {now >= deadline && <p>마감 시간이 지났습니다. 결과 확정을 기다리고 있어요.</p>}
    <p className="text-sm text-gray-600">이 페이지를 떠나도 투표는 계속됩니다. 판정이 확정되면 여기에서 확인할 수 있어요.</p>
  </div>
}

function Final({ data }: { data: FinalResult }) {
  const winners = data.options.filter(o => data.winnerOptionIds.includes(o.id))
  const myOption = data.options.find(o => o.id === data.myOptionId)
  return <div className="space-y-6 break-words">
    <header className="verdict-summary">{data.category && <p className="text-sm text-brown">{categoryName(data.category)}</p>}<p className="font-bold">{data.title}</p>
      <p className="text-sm font-semibold text-burgundy">{data.outcome}</p>
      <h2 className="mt-1 text-4xl font-bold">{winners.map(o => o.label).join(' · ') || '추천 결과가 없습니다'}</h2>
    </header>
    <p className="whitespace-pre-wrap">{data.description}</p>
    {data.imageUrl && <img src={data.imageUrl} alt="고민 첨부 이미지" className="max-h-72 w-full object-contain" />}
    <section className="space-y-4">
      <h3 className="font-bold">전체 투표 {data.totalVotes}명 · 유효 {data.validVotes}표</h3>
      {data.options.map(o => {
        const percent = data.validVotes ? Math.round(1000 * o.votes / data.validVotes) / 10 : 0
        return <div key={o.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <span>{o.label}{data.winnerOptionIds.includes(o.id) && ' · 최종 추천'}</span>
            <span>{o.votes}표 · {percent}%</span>
          </div>
          <div aria-hidden="true" className="verdict-meter"><div className={data.winnerOptionIds.includes(o.id) ? 'winner' : ''} style={{width: percent + '%'}} /></div>
        </div>
      })}
    </section>
    {myOption && <p>내가 선택한 항목 · {myOption.label}</p>}
    {data.achievements.length > 0 && <ParticipationMarks values={data.achievements} />}
    {data.options.some(o => o.reasons.length) && <section className="space-y-3">
      <h3 className="font-bold">익명 추천 사유</h3>
      {data.options.filter(o => o.reasons.length).map(o => <div key={o.id}>
        <h4 className="font-semibold text-brown">{o.label}</h4>
        <ul className="list-disc pl-5">{o.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>
      </div>)}
    </section>}
  </div>
}

function shareText(data: FinalResult) {
  const winners = data.options.filter(o => data.winnerOptionIds.includes(o.id)).map(o => o.label).join(' · ')
  return `[결정청 판결문] ${data.title}\n${data.outcome}${winners && `: ${winners}`}`
}

function ResultContent({ id }: { id: string }) {
  const { open } = useAuth()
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


    <Card className="pixel-book space-y-5"><PixelBook /><header className="jury-heading">{data?.kind === 'waiting' && <span aria-hidden="true" className="pixel-hourglass" />}<h1>{data?.kind === 'final' ? '최종 판결문' : '사건 진행 문서'}</h1></header>
      {(data?.kind === 'final' || data?.kind === 'waiting') && <CaseReference id={id} status={data.kind === 'final' ? '판정 완료' : '판정 대기 중'} />}
      {loading && <p role="status">결과를 조회하고 있어요.</p>}
      {error && <p role="alert">결과를 불러오지 못했어요.</p>}
      {data?.kind === 'waiting' && <Waiting data={data} />}
      {data?.kind === 'final' && <><Final data={data} /><ShareButton path={`/result/${id}`} title={`결정청 판결: ${data.title}`} text={shareText(data)} /></>}
      {data?.kind === 'missing' && <p>존재하지 않는 고민입니다.</p>}
      {data?.kind === 'denied' && <p>고민 등록자 또는 투표 참여자만 확인할 수 있어요.</p>}
      {data?.kind === 'login' && <Button onClick={() => open(`/result/${id}`)}>로그인 후 확인하기</Button>}
      {(error || data?.kind === 'waiting') && <Button variant="secondary" disabled={loading} onClick={() => {
        setError(false); setLoading(true); setRequest(n => n+1)
      }}>{error ? '다시 시도' : '상태 새로고침'}</Button>}
    </Card>
    <nav className="flex flex-wrap gap-4">
      <Button onClick={() => open('/match')}>다른 안건 참여하기</Button>
      <Link className="decision-secondary px-5 py-3" to="/archive">사건 기록실로 돌아가기</Link>
    </nav>
  </section>
}

export default function ResultPage() {
  const { id = '' } = useParams()
  return <ResultContent key={id} id={id} />
}
