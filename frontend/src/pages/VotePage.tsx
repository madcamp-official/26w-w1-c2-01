import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import Button from '../components/ui/Button'
import CaseReference from '../components/CaseReference'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import { readVote, finalizeOptions, submitVote } from '../mocks/voting'

export default function VotePage() {
  const { id = '' } = useParams()
  return <VotingForm key={id} id={id} />
}

function VotingForm({ id }: { id: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof readVote>>>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [suggestion, setSuggestion] = useState('')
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

  const waiting = data && data !== 'denied' && data.phase === 'waiting'
  useEffect(() => {
    if (!data || data === 'denied' || !['ready','suggest','waiting'].includes(data.phase)) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    const refresh = waiting ? window.setInterval(() => setAttempt(n => n+1), 5000) : undefined
    return () => { window.clearInterval(clock); window.clearInterval(refresh) }
  }, [data, waiting])

  async function send(action: 'suggest' | 'skip' | 'vote') {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    try {
      const response = action === 'vote' ? await submitVote(id, choice, reason)
        : await finalizeOptions(id, action === 'suggest' ? suggestion : undefined)
      setData(response)
      setJustVoted(action === 'vote')
    } catch (e) {
      setError(e instanceof Error ? e.message : '제출하지 못했어요. 다시 시도해 주세요.')
      setAttempt(n => n+1)
    } finally {
      setBusy(false)
      locked.current = false
    }
  }

  function renderContent() {
    if (data === undefined) return error ? <Button onClick={() => { setError(''); setAttempt(n => n+1) }}>다시 불러오기</Button>
      : <p role="status">고민을 불러오고 있어요.</p>
    if (data === null) return <p>존재하지 않는 고민입니다.</p>
    if (data === 'denied' || data.phase === 'denied') return <p>참여 권한이 없습니다. 고민 찾기에서 먼저 배정받아 주세요.</p>
    const minutes = Math.max(0, Math.ceil((Date.parse(data.deadline) - now) / 60000))
    const phase = data.phase !== 'voted' && minutes === 0 ? 'closed' : data.phase
    return <>
      <CaseReference id={id} status={{ suggest: '선택지 제안', waiting: '선택지 확정 대기', ready: '비공개 투표', voted: '제출 완료', closed: '투표 마감' }[phase]} /><h2 className="break-words text-xl font-bold">{data.title}</h2>
      <p className="whitespace-pre-wrap break-words">{data.description}</p>
      {data.imageUrl && <img src={data.imageUrl} alt="고민에 첨부된 이미지" className="max-h-72 w-full object-contain" />}
      <p className="text-sm text-gray-600">투표 완료 {data.participantCount} / {data.participantLimit}명 · {minutes ? `마감까지 ${minutes}분` : '마감'}</p>
      {phase === 'voted' ? <div className="space-y-3" role="status">
        <h3 className="font-bold">{justVoted ? '투표를 제출했어요.' : '이미 투표한 고민이에요.'}</h3>
        <p>내가 선택한 항목 · {data.options.find(o => o.id === data.myChoice)?.label}</p>
        <Link className="underline" to={`/result/${id}`}>결과 확인하기</Link>
      </div> : phase === 'closed' ? <p>투표가 마감되었습니다.</p> : <>
        <fieldset disabled={busy} className="space-y-2">
          <legend className="mb-2 font-semibold">{phase === 'ready' ? '투표할 선택지 한 개를 골라주세요' : '현재 선택지'}</legend>
          {data.options.map(o => phase === 'ready' ?
            <label key={o.id} className={`jury-option flex cursor-pointer items-center gap-3 ${choice === o.id ? 'is-selected' : 'border-gray-300'}`}>
              <input type="radio" name="option" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} />
              <span className="min-w-0 break-words">{o.label}{o.suggested && <small className="ml-2 text-burgundy">내 제안</small>}</span>
            </label> : <p key={o.id} className="jury-option break-words">{o.label}</p>)}
        </fieldset>
        {phase === 'waiting' && <p role="status">첫 번째 참여자가 선택지를 확정하면 투표할 수 있어요.</p>}
        {phase === 'suggest' && <>
          <p>등록자가 추가 제안을 허용했습니다. 첫 배심원의 와일드카드로 선택지 하나를 제안할 수 있어요.</p>
          <Input label="새 선택지" value={suggestion} maxLength={80} disabled={busy} onChange={e => setSuggestion(e.target.value)} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Button disabled={busy || !suggestion.trim()} onClick={() => send('suggest')}>선택지 제안하기</Button>
            <Button variant="secondary" disabled={busy} onClick={() => send('skip')}>제안 없이 투표하기</Button>
          </div>
        </>}
        {phase === 'ready' && <>
          <Input label="추천 이유 (선택)" disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
          <Button disabled={busy || !choice} onClick={() => send('vote')}>{busy ? '제출 중…' : '투표 제출'}</Button><p className="text-center text-sm text-brown">다른 배심원의 선택과 추천 이유는 투표 종료 후 공개됩니다.</p>
        </>}
      </>}
    </>
  }

  return <section className="jury-room mx-auto max-w-2xl space-y-5">
    
    <Card className="jury-document space-y-4"><header className="jury-heading"><span className="pixel-seal" aria-hidden="true">決</span><h1>{data && data !== 'denied' && data.phase === 'suggest' ? '선택지 제안서' : '배심원 투표'}</h1></header>
      {renderContent()}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </Card>
    <Link className="inline-block underline" to="/match">다른 고민에 참여하기</Link>
  </section>
}
