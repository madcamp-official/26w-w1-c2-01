import { Link, useParams } from 'react-router'
import Card from '../components/ui/Card'
import { PageTurn, PixelBook } from '../components/PixelBook'
import VotingForm from '../components/VotingForm'

export default function VotePage() {
  const { id = '' } = useParams()
  return (
    <section className="jury-room mx-auto max-w-2xl space-y-5">
      <Card className="pixel-book space-y-4"><PixelBook /><PageTurn />
        <header className="jury-heading"><span className="pixel-seal" aria-hidden="true">決</span><h1>배심원 투표</h1></header>
        <VotingForm key={id} id={id} />
      </Card>
      <Link className="inline-block underline" to="/match">다른 고민에 참여하기</Link>
    </section>
  )
}
