import { archiveCases } from '../mocks/archive'

export default function CaseReference({ id, status }: { id: string; status: string }) {
  const item = archiveCases().find(record => record.id === id)
  return <p className="case-reference">
    {item ? <>사건 제 {item.number}호 · {item.category}</> : <>사건 ID · {id}</>}
    <span>{status}</span>
  </p>
}
