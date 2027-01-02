import { useEffect, useState } from 'react'
import { readBlocks, unblockAuthor } from '../api/moderation'
import Button from './ui/Button'

/** Shown only when there is something to unblock. */
export default function BlockedAuthors() {
  const [blocks, setBlocks] = useState<Awaited<ReturnType<typeof readBlocks>>>([])
  const [busy, setBusy] = useState<number>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    readBlocks().then(rows => { if (active) setBlocks(rows) })
      .catch(() => { if (active) setError('차단 목록을 불러오지 못했어요.') })
    return () => { active = false }
  }, [])

  async function unblock(id: number) {
    setBusy(id)
    setError('')
    try {
      await unblockAuthor(id)
      setBlocks(rows => rows.filter(row => row.id !== id))
    } catch {
      setError('차단을 해제하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(undefined)
    }
  }

  if (!blocks.length && !error) return null
  return <section className="space-y-3 border-t-3 border-dashed border-brown pt-5">
    <h2 className="text-2xl font-bold">차단한 작성자</h2>
    <ul>{blocks.map(row => <li key={row.id} className="file-entry is-compact">
      <div className="min-w-0 flex-1 break-words">
        <p className="text-sm text-brown">{row.name}의 작성자</p>
        {row.title && <p className="mt-1 font-bold">{row.title}</p>}
      </div>
      <Button variant="secondary" className="shrink-0" disabled={busy !== undefined} onClick={() => unblock(row.id)}>차단 해제</Button>
    </li>)}</ul>
    {error && <p role="alert" className="text-burgundy">{error}</p>}
  </section>
}
