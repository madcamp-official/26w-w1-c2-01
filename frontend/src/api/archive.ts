import { list } from './client'
import type { Summary } from './decisions'
import { sampleName, sampleSummaries } from '../mocks/samples'

export interface ClosedCase extends Summary { name: string }

const readClosed = (init?: RequestInit) => list<Summary>('decisions', '&status=CLOSED', init)

/**
 * Every public closed case, oldest verdict first and numbered in that order. Cases end
 * at their deadline, so sorting by it keeps a number fixed once it has been given.
 * Read without the login, because a member's list leaves out the authors they blocked
 * and would number the remaining cases differently.
 */
export async function readNamedCases(): Promise<ClosedCase[]> {
  const rows = await readClosed({ credentials: 'omit' })
  const oldest = (a: Summary, b: Summary) => Date.parse(a.closesAt) - Date.parse(b.closesAt) || a.id - b.id
  return [
    ...rows.sort(oldest).map((row, index) => ({ ...row, name: `사건 제 ${index + 1}호` })),
    ...sampleSummaries.map(row => ({ ...row, name: sampleName(row.id) ?? '' })),
  ].sort(oldest)
}

/** The closed cases this viewer should see. */
export async function readClosedCases() {
  const [named, visible] = await Promise.all([readNamedCases(), readClosed()])
  const ids = new Set([...visible, ...sampleSummaries].map(row => row.id))
  return named.filter(row => ids.has(row.id))
}

/** Case numbers belong to verdicts, so an open case shows its receipt number instead. */
export const pendingName = (id: string | number) => sampleName(id) ?? `접수번호 ${id}`

/** Names of closed cases by ID. Empty when the list cannot be read. */
export async function readCaseNames() {
  const cases = await readNamedCases().catch(() => [])
  return new Map(cases.map(item => [String(item.id), item.name]))
}
