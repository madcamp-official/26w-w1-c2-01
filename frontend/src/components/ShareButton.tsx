import { useState } from 'react'
import Button from './ui/Button'

/** Opens the system share sheet, or copies the link where sharing is unavailable. */
export default function ShareButton({ path, title, text }: { path: string; title: string; text: string }) {
  const [message, setMessage] = useState('')
  const url = window.location.origin + path

  async function share() {
    setMessage('')
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      setMessage('판결 내용과 링크를 복사했어요. 원하는 곳에 붙여넣으세요.')
    } catch {
      setMessage(`복사하지 못했어요. 이 주소를 직접 복사해 주세요: ${url}`)
    }
  }

  return <div className="space-y-3">
    <Button className="w-full" onClick={share}>공유하기</Button>
    <p role="status" className="break-all text-center text-sm">{message}</p>
  </div>
}
