import { pendingName, readCaseNames } from './archive'
import { ApiError, list, request } from './client'
import type { Detail, Summary } from './decisions'
import { sampleActivity, sampleResult } from '../mocks/samples'
import type { ResultView } from '../types/result'

const outcomes = {WINNER:'다수결 추천',JOINT:'공동 추천',CONSENSUS:'합의 추천',SINGLE:'단독 추천',NO_VOTES:'유효 투표 없음'} as const
interface Result {
  verdict: keyof typeof outcomes
  winnerOptionIds:number[]
  tally:{optionId:number;votes:number;reasons:string[]}[]
  voteCount:number
}

export async function isMine(id:number) {
  const mine=await list<Summary>('users/me/decisions').catch(()=>[])
  return mine.some(item=>item.id===id)
}

async function loadResult(id:string): Promise<ResultView> {
  const sample=sampleResult(id)
  if (sample) return sample
  if (!/^[1-9]\d*$/.test(id)) return {kind:'missing'}
  try {
    const path='decisions/'+id
    const row=await request<Detail>(path)
    if (row.status!=='CLOSED') return {
      kind:'waiting',title:row.title,description:row.description,imageUrl:row.imageUrls[0],deadline:row.closesAt,createdAt:row.createdAt,completed:row.voteCount,target:row.jurySize,
      status:'voting',role:row.myOptionId?'voter':'owner',
      canDelete:!row.myOptionId&&await isMine(row.id),
    }
    const result=await request<Result>(path+'/result')
    const tallies=new Map(result.tally.map(t=>[t.optionId,t]))
    return {
      kind:'final',title:row.title,description:row.description,imageUrl:row.imageUrls[0],
      outcome:outcomes[result.verdict],winnerOptionIds:result.winnerOptionIds.map(String),
      totalVotes:result.voteCount,validVotes:result.voteCount,myOptionId:row.myOptionId?.toString(),
      options:row.options.map(o=>({id:String(o.id),label:o.text,votes:tallies.get(o.id)?.votes??0,reasons:tallies.get(o.id)?.reasons??[]})),
    }
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status===401) return {kind:'login'}
      if (e.status===403) return {kind:'denied'}
      if (e.status===404) return {kind:'missing'}
    }
    throw e
  }
}

export async function readResult(id:string): Promise<ResultView & {caseName:string}> {
  const data=await loadResult(id)
  return {...data,caseName:data.kind==='final' ? (await readCaseNames()).get(id)??'사건 기록' : pendingName(id)}
}

interface VoteRecord {
  decisionId:number
  title:string
  status:Summary['status']
  votedAt:string
}
interface Entry {
  id:string
  name:string
  title:string
  role:'owner'|'voter'
  finished:boolean
  status:string
}
export type ActivityResponse = {kind:'list';items:Entry[]} | {kind:'login'}

export async function readMyActivity():Promise<ActivityResponse>{
  const [owned,votes,names]=await Promise.all([list<Summary>('users/me/decisions'),list<VoteRecord>('users/me/votes'),readCaseNames()])
  const items:Omit<Entry,'name'>[]=owned.map(d=>({
    id:String(d.id),title:d.title,role:'owner',finished:d.status==='CLOSED',
    status:d.status==='CLOSED'?'완료':'진행 중',
  }))
  for(const v of votes){
    const entry={id:String(v.decisionId),title:v.title,role:'voter' as const,finished:v.status==='CLOSED',
      status:v.status==='CLOSED'?'완료':'진행 중'}
    items.push(entry)
  }
  return {kind:'list',items:[...items,...sampleActivity].map(item=>({
    ...item,name:item.finished ? names.get(item.id)??'사건 기록' : pendingName(item.id),
  }))}
}
