import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { PixelBook } from '../components/PixelBook'
import TimeBar from '../components/TimeBar'
import DeleteCaseButton from '../components/DeleteCaseButton'
import ReportButton from '../components/ReportButton'
import ShareButton from '../components/ShareButton'
import CaseReference from '../components/CaseReference'
import { useAuth } from '../components/auth'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { sampleName } from '../mocks/samples'
import { isMine, readResult } from '../api/results'
import type { FinalResult, WaitingResult } from '../types/result'

function Waiting({ data }: { data: WaitingResult }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const deadline = Date.parse(data.deadline)
  return <div className="space-y-4">
    <h2 className="break-words text-xl font-bold">{data.title}</h2>
    <p>{data.role === 'owner' ? '내가 등록한 고민' : '내가 투표한 고민'} · 결과 확정 대기 중</p>
    {data.imageUrl && <img src={data.imageUrl} alt="고민에 첨부된 사진" className="case-photo is-large" />}
    {data.description && <p className="whitespace-pre-wrap break-words">{data.description}</p>}
    <TimeBar label="투표 마감" start={data.createdAt ? Date.parse(data.createdAt) : deadline - 86_400_000} end={deadline} now={now} />
    {now >= deadline && <p>마감 시간이 지났습니다. 결과 확정을 기다리고 있어요.</p>}
    <p className="text-sm text-gray-600">이 페이지를 떠나도 투표는 계속됩니다. 판정이 확정되면 여기에서 확인할 수 있어요.</p>
  </div>
}

function Final({ data }: { data: FinalResult }) {
  const winners = data.options.filter(o => data.winnerOptionIds.includes(o.id))
  return <div className="space-y-6 break-words">
    <header className="verdict-summary"><p className="text-2xl font-bold sm:text-3xl">{data.title}</p>
      <h2 className="mt-3 text-4xl font-bold">{winners.map(o => o.label).join(' · ') || '추천 결과가 없습니다'}</h2>
    </header>
    <p className="whitespace-pre-wrap">{data.description}</p>
    {data.imageUrl && <img src={data.imageUrl} alt="고민에 첨부된 사진" className="case-photo is-large" />}
    <section className="space-y-4">
      <h3 className="font-bold">투표 결과</h3>
      {data.options.map(o => {
        const percent = data.validVotes ? 100 * o.votes / data.validVotes : 0
        return <div key={o.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <span>{o.id === data.myOptionId && <span className="my-vote"><span className="sr-only">내가 투표한 항목: </span></span>}{o.label}{data.winnerOptionIds.includes(o.id) && ' · 최종 추천'}</span>
            <span>{o.votes}표</span>
          </div>
          <div aria-hidden="true" className="verdict-meter"><div className={data.winnerOptionIds.includes(o.id) ? 'winner' : ''} style={{width: percent + '%'}} /></div>
        </div>
      })}
    </section>
    {data.options.some(o => o.reasons.length) && <section className="space-y-3">
      <h3 className="font-bold">익명 추천 사유</h3>
      {data.options.filter(o => o.reasons.length).map(o => <div key={o.id}>
        <h4 className="font-semibold text-brown">{o.label}</h4>
        <ul className="list-disc pl-5">{o.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>
      </div>)}
    </section>}
  </div>
}

function ResultContent({ id }: { id: string }) {
  const { open, session } = useAuth()
  const navigate = useNavigate()
  // Set by the case list, so the way back keeps its search and order, and by the profile.
  const from: string | undefined = useLocation().state?.from
  const listPath = from?.startsWith('/records') ? from : undefined
  const [data, setData] = useState<Awaited<ReturnType<typeof readResult>>>()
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
  // Authors cannot report their own case. Guests may be authors, but must log in first.
  const [mine, setMine] = useState<boolean>()
  const finished = data?.kind === 'final'
  useEffect(() => {
    if (session !== 'member' || !finished) return
    let active = true
    void isMine(Number(id)).then(value => { if (active) setMine(value) })
    return () => { active = false }
  }, [id, session, finished])
  const reportable = !sampleName(id) && (data?.kind === 'waiting' ? !data.canDelete
    : finished && (session === 'guest' || (session === 'member' && mine === false)))
  const report = reportable && (data?.kind === 'waiting' || data?.kind === 'final')
    && <ReportButton id={id} title={data.title} onBlocked={() => navigate(from ?? '/archive', { replace: true })} />
  return <section className="mx-auto max-w-2xl space-y-5">


    <Card className="pixel-book space-y-5"><PixelBook /><header className="jury-heading"><h1>{data?.kind === 'final' ? '최종 판결문' : '사건 진행 문서'}</h1></header>
      {(data?.kind === 'final' || data?.kind === 'waiting') && <CaseReference name={data.caseName} status={data.kind === 'final' ? '판정 완료' : '판정 대기 중'} />}
      {loading && <p role="status">결과를 조회하고 있어요.</p>}
      {error && <p role="alert">결과를 불러오지 못했어요.</p>}
      {data?.kind === 'waiting' && <Waiting data={data} />}
      {data?.kind === 'final' && <><Final data={data} /><ShareButton id={id} name={data.caseName} data={data} /></>}
      {data?.kind === 'missing' && <p>존재하지 않는 고민입니다.</p>}
      {data?.kind === 'denied' && <p>고민 등록자 또는 투표 참여자만 확인할 수 있어요.</p>}
      {data?.kind === 'login' && <Button onClick={() => open(`/result/${id}`)}>로그인 후 확인하기</Button>}
      {(error || data?.kind === 'waiting') && <Button variant="secondary" disabled={loading} onClick={() => {
        setError(false); setLoading(true); setRequest(n => n+1)
      }}>{error ? '다시 시도' : '상태 새로고침'}</Button>}
    </Card>
    {data?.kind === 'waiting' ? <nav className="flex flex-wrap gap-4">
      <Link className="decision-secondary px-5 py-3" to={from ?? '/archive'}>돌아가기</Link>
      {data.canDelete && <DeleteCaseButton id={id} title={data.title} deadline={data.deadline}
        onDeleted={() => navigate('/profile', { replace: true })} />}
      {report}
    </nav> : (data || error) && <nav className="flex flex-wrap gap-4">
      <Button onClick={() => open('/match')}>다른 안건 참여하기</Button>
      <Link className="decision-secondary px-5 py-3" to={listPath ?? '/archive'}>{listPath ? '사건 목록으로 돌아가기' : '사건 기록실로 돌아가기'}</Link>
      {report}
    </nav>}
  </section>
}

export default function ResultPage() {
  const { id = '' } = useParams()
  return <ResultContent key={id} id={id} />
}
