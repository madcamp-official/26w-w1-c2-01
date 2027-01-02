import type { FinalResult } from '../types/result'

const labels = { '결정적 한 표': '캐스팅보트', '제안 채택': '와일드카드 승리', '소수 의견': '소수 의견', '만장일치': '만장일치' }
export default function ParticipationMarks({ values }: {values: FinalResult['achievements']}) {
  return <ul className="participation-marks" aria-label="나의 참여 결과">{values.map(value =>
    <li key={value}>{labels[value]}</li>)}</ul>
}
