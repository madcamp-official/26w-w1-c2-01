import { useRef, useState } from 'react'
import { Link } from 'react-router'
import Button from '../components/ui/Button'
import VotingForm from '../components/VotingForm'
import Card from '../components/ui/Card'
import { findMatch } from '../api/decisions'
import { post } from '../api/client'

export default function MatchPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'matched' | 'empty' | 'error'>('idle')
  const [decision, setDecision] = useState<Awaited<ReturnType<typeof findMatch>>>(null)
  const busy = useRef(false)
  const retrySkipId = useRef<number | undefined>(undefined)

  async function requestMatch(skipId?: number) {
    if (busy.current) return
    busy.current = true
    retrySkipId.current = skipId
    setStatus('loading')
    try {
      if (skipId) {
        await post('matching/'+skipId+'/skip')
        retrySkipId.current = undefined
      }
      const next = await findMatch()
      setDecision(next)
      setStatus(next ? 'matched' : 'empty')
    } catch {
      setStatus('error')
    } finally {
      busy.current = false
    }
  }

  return (
    <section className="jury-room mx-auto max-w-2xl space-y-5">
      <Link to="/" className="text-sm underline">메인으로 돌아가기</Link>
      <Card className="jury-document space-y-5"><header className="jury-heading"><span className="pixel-envelope" aria-hidden="true" /><h1>사건 배정서</h1></header>
      <p className="text-sm text-gray-600">배정된 고민에 익명으로 참여해 보세요. 배정 후 5분 안에 투표해야 합니다.</p>
      
        {status === 'idle' && <>
          <p>지금 참여할 수 있는 고민을 찾아보세요.</p>
          <Button onClick={() => requestMatch()}>고민 찾기</Button>
        </>}
        {status === 'loading' && <p role="status" className="locating">배심원으로 참여할 안건을 찾고 있습니다.</p>}
        {status === 'error' && <>
          <p role="alert">고민을 불러오지 못했어요.</p>
          <Button onClick={() => requestMatch(retrySkipId.current)}>다시 시도</Button>
        </>}
        {status === 'empty' && <>
          <p role="status">지금 참여할 수 있는 고민이 없어요.</p>
          <Link className="decision-primary inline-block px-5 py-3" to="/archive">종료된 사건 기록 열람</Link>
        </>}
        {status === 'matched' && decision && (
          <VotingForm key={decision.id} id={String(decision.decisionId)}
            assignment={decision} onNext={requestMatch} />
        )}
      </Card><Link to="/archive" className="inline-block underline">사건 기록실로 돌아가기</Link>
    </section>
  )
}
