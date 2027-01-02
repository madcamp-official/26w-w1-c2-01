import { caseNumber } from '../mocks/samples'

export default function CaseReference({ id, status }: { id: string; status?: string }) {
  return <p className="case-reference">
    {caseNumber(id)}
    {status && <span>{status}</span>}
  </p>
}
