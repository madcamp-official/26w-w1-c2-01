export default function CaseReference({ name, status }: { name: string; status?: string }) {
  return <p className="case-reference">
    {name}
    {status && <span>{status}</span>}
  </p>
}
