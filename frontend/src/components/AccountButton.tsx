import { useState } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from './auth'

export default function AccountButton() {
  const { session, open, signedOut } = useAuth()
  const { pathname } = useLocation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function logout() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      if (response.status !== 204) throw new Error('Logout failed')
      signedOut()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (session === 'checking') return null
  return <div className="text-right">
    <button type="button" className="decision-secondary rounded px-4 py-2" disabled={busy}
      onClick={session === 'member' ? logout : () => open(pathname)}>
      {busy ? '로그아웃 중…' : session === 'member' ? '로그아웃' : '로그인'}
    </button>
    {failed && <p role="alert" className="mt-1 text-sm text-ivory">로그아웃에 실패했습니다. 다시 시도해 주세요.</p>}
  </div>
}
