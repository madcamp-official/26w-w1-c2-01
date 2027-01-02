type Props = { label: string; start: number; end: number; now: number; seconds?: boolean }

function remaining(ms: number, seconds?: boolean) {
  if (ms <= 0) return '마감'
  if (seconds) {
    const left = Math.ceil(ms / 1000)
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} 남음`
  }
  const minutes = Math.ceil(ms / 60000)
  const hours = Math.floor(minutes / 60)
  return [hours && `${hours}시간`, minutes % 60 && `${minutes % 60}분`].filter(Boolean).join(' ') + ' 남음'
}

export default function TimeBar({ label, start, end, now, seconds }: Props) {
  const left = end - now
  const percent = Math.min(100, Math.max(0, 100 * left / Math.max(1, end - start)))
  return <div className="time-bar">
    <p><span>{label}</span><span>{remaining(left, seconds)}</span></p>
    <div aria-hidden="true" className="verdict-meter"><div className={percent <= 20 ? 'is-urgent' : ''} style={{ width: percent + '%' }} /></div>
  </div>
}
