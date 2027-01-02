import { useState } from 'react'
import { caseNumber } from '../mocks/samples'
import type { FinalResult } from '../types/result'
import { renderVerdict } from '../utils/verdictImage'
import Button from './ui/Button'

/** Shares the verdict as a picture, or saves it where files cannot be shared. */
export default function ShareButton({ id, data }: { id: string; data: FinalResult }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function share() {
    setBusy(true)
    setMessage('')
    try {
      const file = new File([await renderVerdict(data, caseNumber(id))], `결정청-판결문-${id}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `결정청 판결문: ${data.title}` })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setMessage('판결문을 사진으로 저장했어요. 저장된 사진을 원하는 곳에 공유해 주세요.')
    } catch {
      setMessage('판결문 사진을 만들지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-3">
    <Button className="w-full" disabled={busy} onClick={share}>{busy ? '사진 만드는 중…' : '공유하기'}</Button>
    <p role="status" className="text-center text-sm">{message}</p>
  </div>
}
