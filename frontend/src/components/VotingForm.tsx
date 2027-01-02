import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from './ui/Button'
import TimeBar from './TimeBar'
import CaseReference from './CaseReference'
import ReportButton from './ReportButton'
import { pendingName } from '../api/archive'
import Input from './ui/Input'
import { categoryName } from '../types/category'
import { type findMatch, readVote, submitVote } from '../api/decisions'

const voteLimitMs = 5 * 60_000

type Props = { id: string } & (
  | { assignment: NonNullable<Awaited<ReturnType<typeof findMatch>>>; onNext: (skipId?: number) => void }
  | { assignment?: undefined; onNext?: undefined }
)

export default function VotingForm({ id, assignment, onNext }: Props) {
  const navigate = useNavigate()
  const [data, setData] = useState<Awaited<ReturnType<typeof readVote>>>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [choice, setChoice] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const [justVoted, setJustVoted] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await readVote(id)
        if (active) setData(result)
      } catch {
        if (active) setError('고민을 불러오지 못했어요.')
      }
    }
    void load()
    return () => { active = false }
  }, [id, attempt])

  const expiresAt = assignment ? Date.parse(assignment.expiresAt) : Infinity
  const expired = now >= expiresAt
  useEffect(() => {
    if (expired || !data || data === 'denied' || data.phase !== 'ready') return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [data, expired])

  async function send() {
    if (locked.current || !data || data === 'denied') return
    if (Date.now() >= Math.min(expiresAt, Date.parse(data.deadline))) {
      setNow(Date.now())
      return
    }
    locked.current = true
    setBusy(true)
    setError('')
    try {
      const response = await submitVote(data, choice, reason)
      setData(response)
      setJustVoted(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : '제출하지 못했어요. 다시 시도해 주세요.')
      setAttempt(n => n+1)
    } finally {
      setBusy(false)
      locked.current = false
    }
  }

  function renderContent() {
    if (expired && (!data || data === 'denied' || data.phase !== 'voted')) {
      return <p role="status">제한시간이 지나 배정이 만료되었습니다.</p>
    }
    if (data === undefined) return error ? <Button onClick={() => { setError(''); setAttempt(n => n+1) }}>다시 불러오기</Button>
      : <p role="status">고민을 불러오고 있어요.</p>
    if (data === null) return <p>존재하지 않는 고민입니다.</p>
    if (data === 'denied' || data.phase === 'denied') return <p>참여 권한이 없습니다. 고민 찾기에서 먼저 배정받아 주세요.</p>
    const deadline = Date.parse(data.deadline)
    const phase = data.phase !== 'voted' && now >= deadline ? 'closed' : data.phase
    return <>
      {assignment && phase === 'ready' && <TimeBar seconds label="투표 제한시간" start={expiresAt - voteLimitMs} end={expiresAt} now={now} />}
      <CaseReference name={pendingName(id)} status={{ ready: '비공개 투표', voted: '제출 완료', closed: '투표 마감' }[phase]} /><h2 className="break-words text-xl font-bold">{data.title}</h2>
      <p className="whitespace-pre-wrap break-words">{data.description}</p>
      {data.imageUrl && <img src={data.imageUrl} alt="고민에 첨부된 사진" className="case-photo is-large" />}
      {data.category && <p className="text-sm text-brown">분류 · {categoryName(data.category)}</p>}
      <TimeBar label="사건 마감" start={data.createdAt ? Date.parse(data.createdAt) : deadline - 86_400_000} end={deadline} now={now} />
      {phase === 'voted' ? <div className="space-y-3" role="status">
        <h3 className="font-bold">{justVoted ? '투표를 제출했어요.' : '이미 투표한 고민이에요.'}</h3>
        <p>내가 선택한 항목 · {data.options.find(o => o.id === data.myChoice)?.label}</p>
        <Link className="underline" to={`/result/${id}`}>결과 확인하기</Link>
      </div> : phase === 'closed' ? <p>투표가 마감되었습니다.</p> : <>
        <fieldset disabled={busy} className="space-y-2">
          <legend className="mb-2 font-semibold">투표할 선택지 한 개를 골라주세요</legend>
          {data.options.map(o =>
            <label key={o.id} className={`jury-option flex cursor-pointer items-center gap-3 ${choice === o.id ? 'is-selected' : 'border-gray-300'}`}>
              <input type="radio" name="option" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} />
              <span className="min-w-0 break-words">{o.label}</span>
            </label>)}
        </fieldset>
        <Input maxLength={500} label="추천 이유 (선택)" disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
        <Button disabled={busy || !choice} onClick={send}>{busy ? '제출 중…' : '투표 제출'}</Button><p className="text-center text-sm text-brown">다른 배심원의 선택과 추천 이유는 투표 종료 후 공개됩니다.</p>
      </>}
    </>
  }

  const voted = data && data !== 'denied' && data.phase === 'voted'
  const inactive = expired || data === null || data === 'denied' ||
    (data && (data.phase === 'closed' || data.phase === 'denied' || now >= Date.parse(data.deadline)))

  return <>
    {renderContent()}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap items-center gap-3">
      {assignment && (voted || inactive
        ? <Button disabled={busy} onClick={() => onNext()}>{voted ? '다른 고민에 참여하기' : '다시 배정받기'}</Button>
        : <Button disabled={busy} variant="secondary" onClick={() => onNext(assignment.id)}>건너뛰기</Button>)}
      {data && data !== 'denied' && data.phase !== 'denied' && (voted || !inactive) &&
        /* Blocking also skips the current assignment, so the next one can be requested at once. */
        <ReportButton id={id} title={data.title} onBlocked={() => onNext ? onNext() : navigate('/match')} />}
    </div>
  </>
}
