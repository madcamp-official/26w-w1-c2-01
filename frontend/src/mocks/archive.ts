import { mockDecisions } from './decisions'
import { publicCaseRecords } from './voting'

const categories: Record<string,string> = {
  'sample-weekend':'일상', 'sample-notebook':'소비', 'sample-class':'여가',
  'sample-waiting':'여가', 'sample-closed':'일상',
}

export function archiveCases() {
  const cases = publicCaseRecords().map(r => ({...r, image: null as File | null, category: categories[r.id] ?? '미분류'}))
  for (const r of mockDecisions) cases.push({
    id: r.id, title: r.title, description: r.description, options: r.options,
    imageUrl: undefined, image: r.image, deadline: r.deadline, participantCount: 0,
    participantLimit: r.participantLimit, category: '미분류',
  })
  return cases.map((r,i) => ({...r, number: String(i+1).padStart(3,'0')}))
}
