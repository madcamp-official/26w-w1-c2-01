import { list } from './client'
import type { Summary } from './decisions'
import { sampleName, sampleSummaries } from '../mocks/samples'

export interface ClosedCase extends Summary { name: string }

/**
 * Every closed case, oldest verdict first and numbered in that order. Cases end at
 * their deadline, so sorting by it keeps a number fixed once it has been given.
 */
export async function readClosedCases(): Promise<ClosedCase[]> {
  const rows = await list<Summary>('decisions', '&status=CLOSED')
  const oldest = (a: Summary, b: Summary) => Date.parse(a.closesAt) - Date.parse(b.closesAt) || a.id - b.id
  return [
    ...rows.sort(oldest).map((row, index) => ({ ...row, name: `사건 제 ${index + 1}호` })),
    ...sampleSummaries.map(row => ({ ...row, name: sampleName(row.id) ?? '' })),
  ].sort(oldest)
}

/** Case numbers belong to verdicts, so an open case shows its receipt number instead. */
export const pendingName = (id: string | number) => sampleName(id) ?? `접수번호 ${id}`

/** Names of closed cases by ID. Empty when the list cannot be read. */
export async function readCaseNames() {
  const cases = await readClosedCases().catch(() => [])
  return new Map(cases.map(item => [String(item.id), item.name]))
}
