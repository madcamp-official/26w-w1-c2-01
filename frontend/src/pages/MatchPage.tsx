import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Button from '../components/ui/Button'
import VotingForm from '../components/VotingForm'
import Card from '../components/ui/Card'
import { findMatch } from '../api/decisions'
import { post } from '../api/client'

export default function MatchPage() {
  const [status, setStatus] = useState<'loading' | 'matched' | 'empty' | 'error'>('loading')
  const [decision, setDecision] = useState<Awaited<ReturnType<typeof findMatch>>>(null)
  const busy = useRef(false)
  const retrySkipId = useRef<number | undefined>(undefined)

  async function loadMatch(skipId?: number) {
    if (busy.current) return
    busy.current = true
    retrySkipId.current = skipId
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

  function requestMatch(skipId?: number) {
    setStatus('loading')
    void loadMatch(skipId)
  }

  // Assign a case as soon as the page opens; the server returns any active assignment.
  const assign = useRef(loadMatch)
  useEffect(() => { void assign.current() }, [])

  return (
    <section className="jury-room mx-auto max-w-2xl space-y-5">
      <Card className="jury-document space-y-5"><h1 className="sr-only">배심원 참여</h1>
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
      </Card>
    </section>
  )
}
