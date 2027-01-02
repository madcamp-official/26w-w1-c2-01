import { pendingName, readNamedCases } from './archive'
import { post, request } from './client'

export const reportReasons = {
  SPAM: '광고·도배',
  ABUSE: '욕설·괴롭힘',
  SEXUAL: '음란물',
  VIOLENCE: '폭력',
  PRIVACY: '개인정보 노출',
  OTHER: '기타',
} as const
export type ReportReason = keyof typeof reportReasons

export const reportCase = (id: string, reason: ReportReason, detail: string) =>
  post<{ id: number }>(`decisions/${id}/reports`, { reason, detail: detail.trim() || undefined })

/** Hides every case of this case's author from the viewer. The author stays anonymous. */
export const blockAuthor = (id: string) => request<{ id: number }>(`decisions/${id}/block`, { method: 'PUT' })
export const unblockAuthor = (blockId: number) => request<null>('users/me/blocks/' + blockId, { method: 'DELETE' })

/** Blocks carry only a case ID, so each is described by the case it was made from. */
export async function readBlocks() {
  const { items } = await request<{ items: { id: number; decisionId: number; createdAt: string }[] }>('users/me/blocks')
  const cases = items.length ? await readNamedCases().catch(() => []) : []
  return items.map(item => {
    const source = cases.find(row => row.id === item.decisionId)
    return { id: item.id, name: source?.name ?? pendingName(item.decisionId), title: source?.title }
  })
}
