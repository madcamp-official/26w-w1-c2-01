import { ApiError, post, request } from './client'
import { sampleResult } from '../mocks/samples'
import type { Category } from '../types/category'
import type { CreateDecisionInput } from '../types/decision'
import type { VoteDetail } from '../types/voting'

export interface Summary {
  id: number
  title: string
  status: 'VOTING' | 'CLOSED'
  closesAt: string
  // Absent until the backend supports them.
  createdAt?: string
  category?: Category
  jurySize: number
  voteCount: number
}
interface Options {
  options: {id:number; text:string}[]
}
export interface Detail extends Summary, Options {
  description: string
  imageUrls: string[]
  myOptionId: number | null
}

/** Description and first image of a case the viewer may open. */
export async function readCase(id: number) {
  const sample = sampleResult(String(id))
  if (sample?.kind === 'final' || sample?.kind === 'waiting') return { description: sample.description, imageUrl: sample.imageUrl }
  const row = await request<Detail>('decisions/' + id)
  return { description: row.description, imageUrl: row.imageUrls[0] as string | undefined }
}

// The API always applies a jury size (3 by default) and closes a case once it is
// reached. Its maximum leaves the deadline as the only thing that ends a case.
const unlimitedJury = 65_535

export async function createDecision(input: CreateDecisionInput) {
  const {image, deadline, ...fields} = input
  const imageIds: number[] = []
  if (image) {
    const body = new FormData()
    body.append('file', image)
    imageIds.push((await request<{id:number}>('images', {method:'POST', body})).id)
  }
  try {
    return await post<{id:number}>('decisions', {...fields, imageIds, closesAt:deadline, jurySize:unlimitedJury})
  } catch (error) {
    if (imageIds.length && error instanceof ApiError && error.status === 400) {
      await request('images/'+imageIds[0], {method:'DELETE'}).catch(() => {})
    }
    throw error
  }
}

/** Requested from the backend, which answers 404 until it supports deletion. */
export const deleteDecision = (id: string) => request<null>('decisions/' + id, { method: 'DELETE' })

export async function findMatch() {
  return post<{id:number; decisionId:number; expiresAt:string} | null>('matching')
}

export async function readVote(id: string): Promise<VoteDetail | 'denied' | null> {
  if (!/^[1-9]\d*$/.test(id)) return null
  try {
    const row = await request<Detail>('decisions/'+id)
    return {
      id, title:row.title, description:row.description, deadline:row.closesAt,
      createdAt:row.createdAt,category:row.category,
      imageUrl:row.imageUrls[0], participantCount:row.voteCount, participantLimit:row.jurySize,
      options:row.options.map(o=>({id:String(o.id),label:o.text})),
      myChoice:row.myOptionId?.toString(),
      phase:row.myOptionId ? 'voted' : row.status==='CLOSED' ? 'closed' : 'ready',
    }
  } catch (e) {
    if (e instanceof ApiError && e.status===403) return 'denied'
    if (e instanceof ApiError && e.status===404) return null
    throw e
  }
}

export async function submitVote(data: VoteDetail, choice:string, reason:string): Promise<VoteDetail> {
  const row = await post<{myOptionId:number;voteCount:number}>('decisions/'+data.id+'/votes',
    {optionId:Number(choice),reason:reason.trim() || undefined})
  return {...data,phase:'voted',myChoice:String(row.myOptionId),participantCount:row.voteCount}
}
