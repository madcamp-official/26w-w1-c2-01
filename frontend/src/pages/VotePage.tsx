import { useParams } from 'react-router'

export default function VotePage() {
  const { id } = useParams()

  return <h1>투표 페이지 - 고민 ID: {id}</h1>
}