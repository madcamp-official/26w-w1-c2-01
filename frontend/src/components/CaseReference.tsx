export default function CaseReference({ id, status }: { id: string; status: string }) {
  return <p className="case-reference">
    사건 제 {id}호
    <span>{status}</span>
  </p>
}
