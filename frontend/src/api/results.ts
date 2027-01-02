import { ApiError, list, request } from './client'
import type { Detail, Summary } from './decisions'
import { sampleActivity, sampleResult } from '../mocks/samples'
import type { FinalResult, ResultView } from '../types/result'

const outcomes = {WINNER:'다수결 추천',JOINT:'공동 추천',CONSENSUS:'합의 추천',SINGLE:'단독 추천',NO_VOTES:'유효 투표 없음'} as const
const marks = {CASTING_VOTE:'결정적 한 표',MINORITY:'소수 의견',UNANIMOUS:'만장일치'} as const
type Badge = keyof typeof marks
interface Result {
  verdict: keyof typeof outcomes
  winnerOptionIds:number[]
  tally:{optionId:number;votes:number;reasons:string[]}[]
  voteCount:number
  badges:Badge[]
}

export async function readResult(id:string): Promise<ResultView> {
  const sample=sampleResult(id)
  if (sample) return sample
  if (!/^[1-9]\d*$/.test(id)) return {kind:'missing'}
  try {
    const path='decisions/'+id
    const row=await request<Detail>(path)
    if (row.status!=='CLOSED') return {
      kind:'waiting',title:row.title,description:row.description,imageUrl:row.imageUrls[0],deadline:row.closesAt,createdAt:row.createdAt,completed:row.voteCount,target:row.jurySize,
      status:'voting',role:row.myOptionId?'voter':'owner',
    }
    const result=await request<Result>(path+'/result')
    const tallies=new Map(result.tally.map(t=>[t.optionId,t]))
    return {
      kind:'final',title:row.title,description:row.description,imageUrl:row.imageUrls[0],
      outcome:outcomes[result.verdict],winnerOptionIds:result.winnerOptionIds.map(String),
      totalVotes:result.voteCount,validVotes:result.voteCount,myOptionId:row.myOptionId?.toString(),
      options:row.options.map(o=>({id:String(o.id),label:o.text,votes:tallies.get(o.id)?.votes??0,reasons:tallies.get(o.id)?.reasons??[]})),
      achievements:result.badges.map(b=>marks[b]),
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

interface VoteRecord {
  decisionId:number
  title:string
  status:Summary['status']
  votedAt:string
  badges:Badge[]
}
interface Entry {
  id:string
  title:string
  role:'owner'|'voter'
  finished:boolean
  status:string
  achievements?:FinalResult['achievements']
}
export type ActivityResponse = {kind:'list';items:Entry[]} | {kind:'login'}

export async function readMyActivity():Promise<ActivityResponse>{
  const [owned,votes]=await Promise.all([list<Summary>('users/me/decisions'),list<VoteRecord>('users/me/votes')])
  const items:Entry[]=owned.map(d=>({
    id:String(d.id),title:d.title,role:'owner',finished:d.status==='CLOSED',
    status:d.status==='CLOSED'?'완료':'진행 중',
  }))
  for(const v of votes){
    const entry:Entry={id:String(v.decisionId),title:v.title,role:'voter',finished:v.status==='CLOSED',
      status:v.status==='CLOSED'?'완료':'진행 중',achievements:v.badges.map(b=>marks[b])}
    items.push(entry)
  }
  return {kind:'list',items:[...items,...sampleActivity]}
}
