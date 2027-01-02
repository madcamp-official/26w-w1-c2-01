import { useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { blockAuthor, reportCase, reportReasons, type ReportReason } from '../api/moderation'
import { useAuth } from './auth'
import { PixelBook } from './PixelBook'
import Button from './ui/Button'

export default function ReportButton({ id, title, onBlocked }: { id: string; title: string; onBlocked: () => void }) {
  const { session, open } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const fieldId = useId()
  const [reason, setReason] = useState<ReportReason | ''>('')
  const [detail, setDetail] = useState('')
  const [block, setBlock] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<'reported' | 'blocked'>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reason) return setError('신고 사유를 선택해 주세요.')
    if (reason === 'OTHER' && !detail.trim()) return setError('기타 사유는 내용을 입력해 주세요.')
    setBusy(true)
    setError('')
    let reported = false
    try {
      await reportCase(id, reason, detail).catch(e => {
        // An earlier report must not stop the author from being blocked.
        if (!(block && e instanceof ApiError && e.status === 409)) throw e
      })
      reported = true
      if (block) await blockAuthor(id)
      setDone(block ? 'blocked' : 'reported')
    } catch (e) {
      setError(reported ? '신고는 접수됐지만 작성자를 차단하지 못했어요. 다시 시도해 주세요.'
        : e instanceof ApiError ? e.message : '신고하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  function start() {
    if (session !== 'member') return open(window.location.pathname)
    setError('')
    setDone(undefined)
    dialog.current?.showModal()
  }

  return <>
    <Button variant="secondary" className="ml-auto" onClick={start}>신고</Button>
    <dialog ref={dialog} aria-labelledby={fieldId + 'title'} className="pixel-book login-document text-left"
      onCancel={e => { if (busy) e.preventDefault() }} onClose={() => { if (done === 'blocked') onBlocked() }}><PixelBook />
      {done ? <div role="status">
        <h2 id={fieldId + 'title'} className="text-2xl font-bold">신고가 접수되었습니다.</h2>
        <p className="my-5">{done === 'blocked' ? '이 작성자의 고민은 더 이상 보이지 않습니다. 차단은 프로필에서 해제할 수 있어요.' : '알려주셔서 감사합니다.'}</p>
        <Button onClick={() => dialog.current?.close()}>확인</Button>
      </div> : <form noValidate className="space-y-5" onSubmit={submit}>
        <h2 id={fieldId + 'title'} className="text-2xl font-bold">고민 신고</h2>
        <p className="font-bold break-words">{title}</p>
        <div>
          <label htmlFor={fieldId + 'reason'} className="mb-2 block text-sm font-medium">신고 사유</label>
          <select id={fieldId + 'reason'} className="w-full px-4 py-3" disabled={busy} value={reason} onChange={e => setReason(e.target.value as ReportReason)}>
            <option value="" disabled>사유를 선택해 주세요</option>
            {Object.entries(reportReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId + 'detail'} className="mb-2 block text-sm font-medium">자세한 내용 {reason === 'OTHER' ? '(필수)' : '(선택)'}</label>
          <textarea id={fieldId + 'detail'} rows={3} maxLength={500} className="block w-full resize-none px-4 py-3" disabled={busy} value={detail} onChange={e => setDetail(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" disabled={busy} checked={block} onChange={e => setBlock(e.target.checked)} />
          <span>이 작성자의 고민을 더 이상 보지 않기</span>
        </label>
        {error && <p role="alert" className="text-burgundy">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="danger" disabled={busy}>{busy ? '접수 중…' : '신고하기'}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => dialog.current?.close()}>취소</Button>
        </div>
      </form>}
    </dialog>
  </>
}
