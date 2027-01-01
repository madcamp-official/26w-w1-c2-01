import { useParams } from 'react-router'

export default function ResultPage() {
  const { id } = useParams()

  return <h1>결과 페이지 - 고민 ID: {id}</h1>
}