import { useParams } from 'react-router'

export default function ReplayPage() {
  const { id } = useParams()

  return <h1>종료된 고민 체험 - 고민 ID: {id}</h1>
}