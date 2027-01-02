import { useId, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { deleteDecision } from '../api/decisions'
import { PixelBook } from './PixelBook'
import Button from './ui/Button'

export default function DeleteCaseButton({ id, title, onDeleted }: { id: string; title: string; onDeleted: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deleteDecision(id)
      dialog.current?.close()
      onDeleted()
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404
        ? '서버에서 삭제하지 못했어요. 아직 삭제를 지원하지 않거나 이미 삭제된 고민입니다.'
        : e instanceof ApiError ? e.message : '삭제하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Button variant="secondary" className="shrink-0 px-3! py-1.5! text-sm" aria-label={`${title} 삭제`}
      onClick={() => { setError(''); dialog.current?.showModal() }}>삭제</Button>
    <dialog ref={dialog} aria-labelledby={heading} className="pixel-book login-document" onCancel={e => { if (busy) e.preventDefault() }}><PixelBook />
      <h2 id={heading} className="text-2xl font-bold">이 고민을 삭제할까요?</h2>
      <p className="mt-5 font-bold break-words">{title}</p>
      <p className="mt-2 mb-5">삭제한 고민은 되돌릴 수 없습니다.</p>
      {error && <p role="alert" className="mb-5 text-burgundy">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} onClick={remove}>{busy ? '삭제 중…' : '삭제하기'}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => dialog.current?.close()}>취소</Button>
      </div>
    </dialog>
  </>
}
